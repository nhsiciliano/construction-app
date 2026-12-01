// Tests adversariales de los assets del hero (cuadros vs. fotos de etapa), de los datos de content.js
// y del HTML de la sección #unidades (patrón ARIA de pestañas). Solo lectura sobre el repo.
// Los tests de HTML usan dist/index.html (correr `npm run build` antes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { frameIndices, framePath, centerCrop } from '../src/lib/frames.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const pub = (p) => path.join(ROOT, 'public', p);
const seq = JSON.parse(await readFile(path.join(ROOT, 'src/data/sequence.json'), 'utf8'));
const manifest = JSON.parse(await readFile(path.join(ROOT, 'src/data/images.json'), 'utf8'));
const { units, stages } = await import(pathToFileURL(path.join(ROOT, 'src/data/content.js')).href);
const exists = (p) => access(p).then(() => true, () => false);
const html = await readFile(path.join(ROOT, 'dist/index.html'), 'utf8').catch(() => null);

const W = 320, H = 180;
const grey = (p, w = W, h = H) => sharp(p).resize(w, h, { fit: 'fill' }).removeAlpha().greyscale().raw().toBuffer();
const frame = (i) => pub(framePath(seq.framePath, i, seq.pad));

// ---------- Alineación cuadro ↔ foto de etapa ----------
// Comparar la imagen entera no discrimina (los cuadros vecinos a la marca son casi idénticos), así que se compara
// solo donde la foto de la etapa k difiere de la k-1: ahí el cuadro de la marca debe coincidir con la foto k y el
// cuadro de media transición antes (marca - 30) todavía no. Una marca corrida media transición o más falla.
test('cada marca de etapa cae en el cuadro donde el video ya muestra esa foto (y no antes)', async () => {
  const st = await Promise.all(seq.stages.filter((s) => s.still).map((s) => grey(pub(s.still))));
  const withStill = seq.stages.filter((s) => s.still);
  const quarter = Math.round((seq.stages[1].frame - seq.stages[0].frame) / 2);
  for (let k = 1; k < withStill.length; k++) {
    const mask = []; for (let i = 0; i < st[k].length; i++) if (Math.abs(st[k][i] - st[k - 1][i]) > 25) mask.push(i);
    assert.ok(mask.length > 200, `${withStill[k].id}: la foto casi no difiere de la anterior (${mask.length} px)`);
    const d = (a) => { let s = 0; for (const i of mask) s += Math.abs(a[i] - st[k][i]); return s / mask.length; };
    const m = withStill[k].frame - 1;
    const at = d(await grey(frame(m))), before = d(await grey(frame(m - quarter)));
    assert.ok(at < 3, `${withStill[k].id}: cuadro ${m + 1} vs foto: ${at.toFixed(2)}`);
    assert.ok(before > 10 && before > 5 * at, `${withStill[k].id}: el cuadro ${m + 1 - quarter} ya parece la foto (${before.toFixed(2)} vs ${at.toFixed(2)})`);
  }
});

test('la marca 0 y la última coinciden con su foto en toda la imagen', async () => {
  for (const s of [seq.stages[0], seq.stages.at(-1)].filter((x) => x.still)) {
    const [a, b] = await Promise.all([grey(frame(s.frame - 1)), grey(pub(s.still))]);
    let sum = 0; for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
    assert.ok(sum / a.length < 2, `${s.id}: ${(sum / a.length).toFixed(2)}`);
  }
  assert.equal(seq.stages.at(-1).frame, seq.frameCount, 'la última etapa es el último cuadro');
});

test('celular: el cuadro vertical de cada marca coincide con la foto -m de la etapa', async () => {
  for (const s of seq.stages.filter((x) => x.still)) {
    const e = manifest[s.still];
    const mob = pub(framePath(seq.mobile.framePath, s.frame - 1, seq.pad));
    const [a, b] = await Promise.all([grey(mob, 160, 200), grey(pub(e.portrait.src), 160, 200)]);
    let sum = 0; for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
    assert.ok(sum / a.length < 3, `${s.id}: ${(sum / a.length).toFixed(2)}`);
  }
});

test('cuadros celulares que NO son marca (mitad de transición) = recorte centrado del original', async () => {
  // El test existente de frames.adversarial ahora solo mira índices que son todos marcas (0, 120, 180, 360).
  const marks = new Set(seq.stages.map((s) => s.frame - 1));
  const mob = frameIndices(seq, 'mobile').filter((i) => !marks.has(i));
  const picks = [mob[Math.floor(mob.length * 0.1)], mob[Math.floor(mob.length / 2)], mob.at(-2)];
  for (const i of picks) {
    assert.ok(!marks.has(i));
    const orig = frame(i), crop = pub(framePath(seq.mobile.framePath, i, seq.pad));
    const meta = await sharp(orig).metadata(), c = centerCrop(meta.width, meta.height, seq.mobile.aspect);
    const cm = await sharp(crop).metadata();
    const ref = await sharp(orig).extract(c).resize(cm.width, cm.height).removeAlpha().raw().toBuffer();
    const got = await sharp(crop).removeAlpha().raw().toBuffer();
    let sum = 0; for (let k = 0; k < ref.length; k++) sum += Math.abs(ref[k] - got[k]);
    assert.ok(sum / ref.length < 4, `cuadro ${i + 1}: ${(sum / ref.length).toFixed(2)}`);
  }
});

// ---------- Datos ----------
test('contrato de sequence.json con la composición: 361 cuadros, una etapa cada 60, todas con foto', async () => {
  // Los tests existentes ahora filtran por `still`: si una etapa perdiera su foto por error, se adaptarían en silencio.
  const comp = await readFile(path.join(ROOT, 'assets-src/hero-video/index.html'), 'utf8');
  const T = +comp.match(/const T = ([\d.]+)/)[1], dur = +comp.match(/data-composition-id="main"[^>]*data-duration="([\d.]+)"/)[1];
  assert.equal(seq.frameCount, Math.round(dur * 30));
  assert.deepEqual(seq.stages.map((s) => s.frame), seq.stages.map((_, k) => 1 + k * T * 30));
  assert.ok(seq.stages.every((s) => typeof s.still === 'string' && s.still), 'todas las etapas tienen foto');
  assert.equal(seq.frameCount, 361);
});

test('content.js: una entrada de texto por etapa de sequence.json (el script indexa stages[i + 1])', () => {
  assert.equal(stages.length, seq.stages.length);
});

test('content.js units: ids únicos, img con entrada en images.json (srcset) y archivo en public, alt no vacío y distinto', async () => {
  assert.equal(new Set(units.map((u) => u.id)).size, units.length);
  assert.equal(new Set(units.map((u) => u.alt)).size, units.length);
  for (const u of units) {
    assert.ok(u.alt && u.alt.trim().length > 10, u.id);
    assert.ok(manifest[u.img], `${u.img} sin entrada en images.json: <Img> sale sin srcset ni medidas`);
    assert.ok(await exists(pub(u.img)), u.img);
    for (const v of manifest[u.img].variants) assert.ok(await exists(pub(v.src)), v.src);
  }
});

// ---------- HTML de #unidades ----------
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].slice(1).map((m) => [m[1], (m[2] ?? '').replace(/&amp;/g, '&')]));

test('#unidades: tablist/tab/tabpanel bien enlazados, un solo tab con tabindex=0 y un solo panel visible', { skip: !html && 'falta dist/' }, () => {
  const sec = html.slice(html.indexOf('role="tablist"') - 200);
  const tablist = attrs(sec.match(/<div[^>]*role="tablist"[^>]*>/)[0]);
  assert.ok(tablist['aria-label'] || tablist['aria-labelledby'], 'tablist sin nombre accesible');
  const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map((m) => attrs(m[0]));
  const panels = [...html.matchAll(/<div[^>]*role="tabpanel"[^>]*>/g)].map((m) => attrs(m[0]));
  assert.equal(tabs.length, units.length); assert.equal(panels.length, units.length);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), [], 'ids duplicados');
  tabs.forEach((t, i) => {
    const p = panels.find((x) => x.id === t['aria-controls']);
    assert.ok(p, `tab ${i}: aria-controls apunta a ${t['aria-controls']}`);
    assert.equal(p['aria-labelledby'], t.id, `panel ${p.id}`);
  });
  assert.deepEqual(tabs.map((t) => t.tabindex), ['0', ...Array(units.length - 1).fill('-1')]);
  assert.deepEqual(tabs.map((t) => t['aria-selected']), ['true', ...Array(units.length - 1).fill('false')]);
  assert.deepEqual(panels.map((p) => 'hidden' in p), [false, ...Array(units.length - 1).fill(true)]);
});

test('#unidades: una foto por unidad en .units-media, solo la primera con is-active, cada una con su alt', { skip: !html && 'falta dist/' }, () => {
  const media = html.match(/<div[^>]*class="units-media[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<div[^>]*role="tabpanel"/)[1];
  const wraps = [...media.matchAll(/<div[^>]*class="([^"]*unit-img[^"]*)"[^>]*>\s*(<img[^>]*>)/g)];
  assert.equal(wraps.length, units.length);
  wraps.forEach((w, i) => {
    assert.equal(/\bis-active\b/.test(w[1]), i === 0, `foto ${i}: ${w[1]}`);
    const a = attrs(w[2]);
    assert.equal(a.src, units[i].img); assert.equal(a.alt, units[i].alt);
    assert.ok(a.srcset && a.width && a.height, `foto ${i} sin srcset/medidas`);
  });
});
