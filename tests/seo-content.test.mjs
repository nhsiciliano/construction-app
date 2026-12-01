// SEO, legales y coherencia de los datos del proyecto (src/data/vertice.ts).
// Los tests de HTML usan dist/ (correr `npm run build` antes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = (f) => path.join(ROOT, 'dist', f);
const read = (f) => readFile(dist(f), 'utf8').catch(() => null);
const html = await read('index.html');
const skip = !html && 'falta dist/';

const { default: config } = await import(pathToFileURL(path.join(ROOT, 'astro.config.mjs')).href);
const SITE = new URL('/', config.site).href;
const { units } = await import(pathToFileURL(path.join(ROOT, 'src/data/content.js')).href);
const V = await import(pathToFileURL(path.join(ROOT, 'src/data/vertice.ts')).href);

const meta = (key) => html.match(new RegExp(`<meta[^>]*(?:property|name)="${key}"[^>]*content="([^"]*)"`))?.[1];

test('site apunta al dominio de producción', () => {
  assert.equal(SITE, 'https://verticepremium.vercel.app/');
});

test('head: canonical, og y twitter con URLs absolutas del dominio', { skip }, () => {
  assert.equal(html.match(/<link rel="canonical" href="([^"]+)"/)?.[1], SITE);
  assert.equal(meta('og:url'), SITE);
  for (const k of ['og:image', 'twitter:image']) assert.equal(meta(k), new URL('/og.jpg', SITE).href, k);
  for (const k of ['description', 'og:title', 'og:description', 'og:locale', 'twitter:card']) assert.ok(meta(k), `falta ${k}`);
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.ok(!/vertice-premium\.vercel\.app/.test(html), 'quedó el dominio viejo');
});

test('og.jpg existe y mide 1200×630; favicon y apple-touch-icon publicados', { skip }, async () => {
  const m = await sharp(dist('og.jpg')).metadata();
  assert.deepEqual([m.width, m.height, m.format], [1200, 630, 'jpeg']);
  assert.equal(meta('og:image:width'), '1200'); assert.equal(meta('og:image:height'), '630');
  await access(dist('favicon.svg')); await access(dist('apple-touch-icon.png'));
});

test('JSON-LD válido, con dirección y cantidad de unidades de vertice.ts', { skip }, () => {
  const raw = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(raw, 'falta JSON-LD');
  const ld = JSON.parse(raw);
  assert.equal(ld.url, SITE);
  assert.equal(ld.numberOfAccommodationUnits, V.proyecto.unidades);
  assert.equal(ld.address.streetAddress, V.contacto.direccion.calle);
  assert.ok(!('offers' in ld), 'el listado es ficticio: sin ofertas ni precios en datos estructurados');
});

test('robots.txt y sitemap.xml usan el dominio; la 404 no se indexa', { skip }, async () => {
  assert.match(await read('robots.txt'), new RegExp(`Sitemap: ${SITE}sitemap.xml`));
  const sm = await read('sitemap.xml');
  assert.match(sm, new RegExp(`<loc>${SITE}</loc>`));
  assert.ok(!/404/.test(sm));
  assert.match(await read('404.html'), /<meta name="robots" content="noindex"/);
});

test('aviso legal en el footer; el footer conserva sus dos líneas', { skip }, () => {
  const footer = html.match(/<footer[\s\S]*?<\/footer>/)[0];
  assert.ok(footer.includes(V.legales), 'falta el texto de legales');
  assert.ok(footer.includes('VÉRTICE PREMIUM · Preventa abierta'));
  assert.ok(footer.includes('Diseño y desarrollo: OnionDev'));
});

test('vertice.ts: cada pestaña de unidades tiene tipos, precio y disponibilidad', () => {
  for (const u of units) {
    assert.ok(V.tipos.some((t) => t.tipologia === u.name), `sin tipos para ${u.name}`);
    assert.ok(V.precios.resumen.some((r) => r.tipologia === u.name), `sin precios para ${u.name}`);
    assert.ok(V.precios.disponibilidad.some((d) => d.tipologia === u.name), `sin disponibilidad para ${u.name}`);
  }
});

test('vertice.ts: disponibilidad suma las unidades del proyecto y nunca supera el total', () => {
  const total = V.precios.disponibilidad.reduce((a, d) => a + d.total, 0);
  assert.equal(total, V.proyecto.unidades);
  for (const d of V.precios.disponibilidad) assert.ok(d.disponibles >= 0 && d.disponibles <= d.total, d.tipologia);
});

test('vertice.ts: m² totales = cubiertos + semicubiertos en cada tipo', () => {
  for (const t of V.tipos) assert.equal(t.m2Cubiertos + t.m2Semicubiertos, t.m2Totales, t.id);
});

test('#unidades muestra cada tipo con su precio desde', { skip }, () => {
  for (const t of V.tipos) {
    assert.ok(html.includes(t.nombre), `falta ${t.nombre}`);
    assert.ok(html.includes(`Desde USD ${new Intl.NumberFormat('es-AR').format(t.precioDesde)}`), `precio de ${t.id}`);
  }
});

test('la etapa final del hero y las preguntas usan la misma fecha de posesión que vertice.ts', async () => {
  const { stages } = await import(pathToFileURL(path.join(ROOT, 'src/data/content.js')).href);
  const [y, m] = V.proyecto.posesionEstimada.split('-').map(Number);
  const mes = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('es-AR', { month: 'long', timeZone: 'UTC' });
  const last = stages.at(-1);
  assert.match(last.kicker.toLowerCase(), new RegExp(`posesión · ${mes} ${y}`));
  assert.equal(last.date.toLowerCase(), `${mes.slice(0, 3)} ${y}`);
  assert.match(V.formasDePago.escrituracion.toLowerCase(), new RegExp(`${mes} ${y}`));
});

test('las cifras escritas a mano en content.js coinciden con vertice.ts', async () => {
  const { stages, tech } = await import(pathToFileURL(path.join(ROOT, 'src/data/content.js')).href);
  const nf = (v) => new Intl.NumberFormat('es-AR').format(v);
  const texto = JSON.stringify({ stages, tech });
  assert.ok(texto.includes(`${nf(V.proyecto.terrenoM2)} m²`), 'm² de terreno');
  assert.ok(texto.includes(`${V.proyecto.pisos} pisos. ${V.proyecto.unidades} residencias`), 'pisos y residencias');
  assert.ok(/tres subsuelos/.test(texto) && V.proyecto.subsuelos === 3, 'subsuelos');
  assert.equal(Math.max(...stages.map((s) => s.floors)), V.proyecto.pisos);
});
