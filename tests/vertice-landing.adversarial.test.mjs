// Tests adversariales del diff de datos del proyecto (vertice.ts) y SEO:
//  - Barrido del HTML construido (dist/): sin "undefined"/"NaN"/"Invalid Date", ids únicos, anclas con destino.
//  - Pestañas de unidades y tabla de precios: cifras tal cual de vertice.ts.
//  - Contrato "el build falla si falta un dato": se construye una copia temporal de src/ con datos mutados.
//  - JSON-LD: datos con "</script>" no deben romper el bloque.
//  - Botón flotante de WhatsApp: oculto no debe ser alcanzable con Tab.
// Los tests de HTML usan dist/ (correr `npm run build` antes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, cp, symlink, mkdir, realpath } from 'node:fs/promises';
import { rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = await readFile(path.join(ROOT, 'dist/index.html'), 'utf8').catch(() => null);
const skip = !html && 'falta dist/';
const { units } = await import(pathToFileURL(path.join(ROOT, 'src/data/content.js')).href);
const V = await import(pathToFileURL(path.join(ROOT, 'src/data/vertice.ts')).href);
const F = await import(pathToFileURL(path.join(ROOT, 'src/lib/format.ts')).href);

const usd = (v) => `USD ${new Intl.NumberFormat('es-AR').format(v)}`;
/** Texto visible aproximado: sin <script>/<style> ni atributos. */
const visible = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
const section = (id) => html.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`))?.[0];

// ─────────────────────────────── Barrido del HTML ───────────────────────────────

test('dist: ningún valor roto en el texto visible (undefined, NaN, Invalid Date, [object Object], null)', { skip }, () => {
  const txt = visible(html);
  for (const bad of ['undefined', 'NaN', 'Invalid Date', '[object Object]', ' null ']) {
    assert.ok(!txt.includes(bad), `aparece "${bad}" en el HTML visible`);
  }
});

test('dist: ids únicos y cada href="#x" tiene destino', { skip }, () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dup, [], 'ids duplicados');
  const anchors = [...html.matchAll(/href="#([^"]*)"/g)].map((m) => m[1]);
  for (const a of anchors) assert.ok(ids.includes(a), `#${a} no tiene destino`);
});

// ─────────────────────────────── Pestañas de unidades ───────────────────────────────

test('pestañas: m² de cada pestaña = resumen.m2; panel con pisos (singular/plural) y "X de Y disponibles"', { skip }, () => {
  for (const u of units) {
    const r = V.precios.resumen.find((x) => x.tipologia === u.name);
    const d = V.precios.disponibilidad.find((x) => x.tipologia === u.name);
    const tab = html.match(new RegExp(`<button[^>]*id="unit-tab-${u.id}"[\\s\\S]*?</button>`))?.[0];
    assert.ok(tab, `falta pestaña ${u.id}`);
    assert.ok(tab.includes(`${r.m2} m²`), `m² de la pestaña ${u.name}`);
    const panel = html.match(new RegExp(`<div[^>]*id="unit-panel-${u.id}"[\\s\\S]*?(?=<div[^>]*role="tabpanel"|</div>\\s*</div>\\s*</div>\\s*</section>)`))?.[0];
    assert.ok(panel, `falta panel ${u.id}`);
    const pisos = [...new Set(V.tipos.filter((t) => t.tipologia === u.name).map((t) => t.pisos))];
    const plural = pisos.some((p) => /\s(a|y)\s/.test(p));
    assert.match(panel, new RegExp(`${plural ? 'Pisos' : 'Piso'} ${pisos.join(' · ')} · ${d.disponibles} de ${d.total} disponibles`));
    for (const t of V.tipos.filter((x) => x.tipologia === u.name)) {
      assert.ok(panel.includes(t.nombre), `${t.nombre} en el panel de ${u.name}`);
      assert.ok(panel.includes(`Desde ${usd(t.precioDesde)}`), `precio de ${t.id} en su panel`);
      // Cada ambiente aparece en la tabla de su tipo.
      for (const a of t.ambientes) assert.ok(panel.includes(a.nombre), `${a.nombre} (${t.id})`);
    }
    // Ningún tipo de otra tipología se cuela en el panel.
    for (const t of V.tipos.filter((x) => x.tipologia !== u.name)) assert.ok(!panel.includes(`>${t.nombre}<`), `${t.nombre} no debe estar en ${u.name}`);
  }
});

test('precios: la tabla muestra resumen tal cual (desde/hasta/m²) y disponibilidad por tipología', { skip }, () => {
  const s = section('precios');
  assert.ok(s, 'falta #precios');
  const rows = [...s.matchAll(/<tr[\s\S]*?<\/tr>/g)].map((m) => m[0]).slice(1); // sin thead
  assert.equal(rows.length, V.precios.resumen.length);
  V.precios.resumen.forEach((r, i) => {
    const d = V.precios.disponibilidad.find((x) => x.tipologia === r.tipologia);
    const row = rows[i];
    assert.ok(row.includes(`>${r.tipologia}<`), r.tipologia);
    assert.ok(row.includes(`${r.m2} m²`), `m² ${r.tipologia}`);
    assert.ok(row.includes(usd(r.desde)), `desde ${r.tipologia}`);
    assert.ok(row.includes(usd(r.hasta)), `hasta ${r.tipologia}`);
    assert.ok(row.includes(`${d.disponibles} de ${d.total}`), `stock ${r.tipologia}`);
    assert.match(row, new RegExp(`--p:${d.disponibles / d.total}`));
  });
});

// ─────────────────────────────── format.ts ───────────────────────────────

test('format.mes: valores válidos', () => {
  assert.equal(F.mes('2028-02'), 'Febrero 2028');
  assert.equal(F.mes('2025-03'), 'Marzo 2025');
});

test('format.mes: una fecha mal cargada en vertice.ts no debe publicarse en silencio', () => {
  // "2028" (sin mes) devuelve "Invalid Date" y "2028-13" devuelve "Enero 2029" sin avisar.
  assert.throws(() => F.mes('2028'), 'mes("2028") debería fallar en el build');
  assert.throws(() => F.mes('2028-13'), 'mes("2028-13") debería fallar en el build');
});

// ─────────────────────────────── Botón flotante de WhatsApp ───────────────────────────────

test('wa-float: mientras está oculto (opacity 0) no debe ser alcanzable con Tab ni anunciado', { skip }, async () => {
  // Estado inicial en el HTML: sin .is-on. El CSS solo pone opacity:0 y pointer-events:none,
  // que no sacan el <a> del orden de tabulación (con Shift+Tab desde arriba de todo el foco cae en un botón invisible).
  const tag = html.match(/<a[^>]*class="wa-float[^"]*"[^>]*>/)?.[0];
  assert.ok(tag, 'falta .wa-float');
  const css = (await Promise.all([...html.matchAll(/href="(\/_astro\/[^"]+\.css)"/g)].map((m) => readFile(path.join(ROOT, 'dist', m[1]), 'utf8'))))
    .join('\n') + [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
  const hiddenRule = css.match(/\.wa-float\[[^\]]*\]\{[^}]*\}|\.wa-float\{[^}]*\}/g)?.join('') ?? '';
  const outOfTabOrder = /\sinert(\s|=|>)|tabindex="-1"/.test(tag) || /visibility:\s*hidden|display:\s*none/.test(hiddenRule);
  assert.ok(outOfTabOrder, 'el botón oculto sigue en el orden de tabulación');
});

// ─────────────────────────────── Builds con datos mutados ───────────────────────────────

const ASTRO = path.join(ROOT, 'node_modules/astro/bin/astro.mjs');
const tmps = [];
process.on('exit', () => tmps.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Copia src/ + config a un directorio temporal, aplica `mutate` sobre {archivo: texto} y construye. */
async function buildWith(mutate) {
  // realpath: en macOS /var → /private/var y Astro/Vite se confunden con el root sin resolver.
  const dir = await realpath(await mkdtemp(path.join(tmpdir(), 'vertice-adv-')));
  tmps.push(dir);
  await cp(path.join(ROOT, 'src'), path.join(dir, 'src'), { recursive: true });
  for (const f of ['astro.config.mjs', 'package.json']) await cp(path.join(ROOT, f), path.join(dir, f));
  await symlink(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'));
  await mkdir(path.join(dir, 'public')); // sin frames ni media: el build no los lee
  // Cachés y salida intermedia dentro del temporal: node_modules es un symlink al del repo y, sin esto,
  // Astro/Vite escribirían en node_modules/.astro, node_modules/.vite y .astro/ del proyecto real.
  const cfg = path.join(dir, 'astro.config.mjs');
  await writeFile(cfg, (await readFile(cfg, 'utf8')).replace('defineConfig({', "defineConfig({ cacheDir: './.adv-cache', vite: { cacheDir: './.adv-cache/vite' },"));
  for (const [rel, fn] of Object.entries(mutate)) {
    const p = path.join(dir, rel);
    const before = await readFile(p, 'utf8');
    const after = fn(before);
    assert.notEqual(after, before, `la mutación de ${rel} no cambió nada`);
    await writeFile(p, after);
  }
  const r = spawnSync(process.execPath, [ASTRO, 'build', '--root', dir], { cwd: dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' } });
  return { code: r.status, out: `${r.stdout}\n${r.stderr}`, read: (f) => readFile(path.join(dir, 'dist', f), 'utf8') };
}

test('build: una pestaña cuyo name no coincide con vertice.ts ("Penthouse " con espacio) hace fallar el build', async () => {
  const r = await buildWith({ 'src/data/content.js': (s) => s.replace("name: 'Penthouse' }", "name: 'Penthouse ' }") });
  assert.notEqual(r.code, 0, 'el build no falló');
  assert.match(r.out, /vertice\.ts no tiene tipos, precios o disponibilidad para "Penthouse "/);
});

test('build: si a disponibilidad le falta una tipología presente en resumen, el error la nombra (no un TypeError opaco)', async () => {
  // Fila nueva en resumen sin su disponibilidad (p. ej. "Local comercial"): no tiene pestaña, así que el chequeo
  // de index.astro no la ve y la que revienta es Precios.astro con `d.disponibles` sobre undefined.
  const r = await buildWith({
    'src/data/vertice.ts': (s) => s.replace(
      '{ tipologia: "Penthouse", m2: "310", desde: 3875000, hasta: 3906000 },',
      '{ tipologia: "Penthouse", m2: "310", desde: 3875000, hasta: 3906000 },\n    { tipologia: "Local comercial", m2: "90", desde: 500000, hasta: 500000 },'),
  });
  assert.notEqual(r.code, 0, 'el build no falló: se publicaría una fila sin disponibilidad');
  assert.match(r.out, /Local comercial/, `el error no nombra la tipología:\n${r.out.split('\n').filter((l) => /error/i.test(l)).slice(0, 3).join('\n')}`);
});

test('JSON-LD: un dato con "</script>" no rompe el bloque ni inyecta HTML', async () => {
  const r = await buildWith({
    'src/data/vertice.ts': (s) => s.replace('nombre: "VÉRTICE PREMIUM",', 'nombre: "VÉRTICE </script><script>window.__pwn=1</script>",'),
  });
  assert.equal(r.code, 0, r.out.slice(-800));
  const out = await r.read('index.html');
  // Dentro de un atributo entre comillas (og:site_name, twitter:title) el "<" es texto, no una etiqueta:
  // se quitan los valores de atributos y se busca un <script> inyectado en el marcado real.
  const markup = out.replace(/="[^"]*"/g, '=""');
  assert.ok(!markup.includes('<script>window.__pwn=1</script>'), 'el </script> del dato cerró el JSON-LD y se inyectó un <script>');
  const raw = out.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  assert.doesNotThrow(() => JSON.parse(raw), 'el JSON-LD quedó truncado');
  assert.ok(JSON.parse(raw).name.includes('</script>'));
});
