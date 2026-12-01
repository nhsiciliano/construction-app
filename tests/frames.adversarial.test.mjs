// Tests adversariales de src/lib/frames.js, src/lib/images.js, src/data/images.json y del HTML generado.
// Solo lectura sobre el repo. Los tests de HTML usan dist/index.html (correr `npm run build` antes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { frameIndices, framePath, centerCrop } from '../src/lib/frames.js';
import { srcset, smallest } from '../src/lib/images.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const pub = (p) => path.join(ROOT, 'public', p);
const seq = JSON.parse(await readFile(path.join(ROOT, 'src/data/sequence.json'), 'utf8'));
const manifest = JSON.parse(await readFile(path.join(ROOT, 'src/data/images.json'), 'utf8'));
const exists = (p) => access(p).then(() => true, () => false);

// ---------- frameIndices ----------
test('frameIndices desktop = 0..frameCount-1', () => {
  assert.deepEqual(frameIndices(seq, 'desktop'), Array.from({ length: seq.frameCount }, (_, i) => i));
});

test('frameIndices mobile: ordenado, sin duplicados, contiene todas las marcas y el primer cuadro', () => {
  const m = frameIndices(seq, 'mobile');
  assert.deepEqual(m, [...new Set(m)].sort((a, b) => a - b));
  for (const s of seq.stages) assert.ok(m.includes(s.frame - 1), `falta la marca ${s.frame - 1}`);
  assert.equal(m[0], 0);
  assert.ok(m.every((i) => i % seq.mobile.step === 0 || seq.stages.some((s) => s.frame - 1 === i)));
});

test('frameIndices mobile coincide EXACTAMENTE con public/frames-mobile (sin faltantes ni sobrantes)', async () => {
  const want = frameIndices(seq, 'mobile').map((i) => path.basename(framePath(seq.mobile.framePath, i, seq.pad))).sort();
  const have = (await readdir(pub(path.dirname(seq.mobile.framePath)))).filter((f) => !f.startsWith('.')).sort();
  assert.deepEqual(have, want);
});

test('frames-avif tiene los frameCount cuadros', async () => {
  const want = frameIndices(seq, 'desktop').map((i) => path.basename(framePath(seq.framePathAvif, i, seq.pad))).sort();
  const have = (await readdir(pub(path.dirname(seq.framePathAvif)))).filter((f) => !f.startsWith('.')).sort();
  assert.deepEqual(have, want);
});

test('frameIndices con step inválido (0 / ausente) no debería degradar en silencio a "solo marcas"', () => {
  for (const step of [0, undefined, -2, 1.5]) {
    const m = frameIndices({ ...seq, mobile: { ...seq.mobile, step } }, 'mobile');
    assert.ok(m.length > seq.stages.length, `step=${step} → ${m.length} cuadros (solo marcas)`);
  }
});

test('framePath: relleno y desborde del pad', () => {
  assert.equal(framePath('/x/f_{n}.avif', 0, 4), '/x/f_0001.avif');
  assert.equal(framePath('/x/f_{n}.avif', 348, 4), '/x/f_0349.avif');
  assert.equal(framePath('/x/f_{n}.avif', 99999, 4), '/x/f_100000.avif'); // no trunca
});

// ---------- centerCrop ----------
test('centerCrop (propiedad): dentro de los límites, centrado ±0.5 px, proporción ±1/alto', () => {
  let seed = 42;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let k = 0; k < 5000; k++) {
    const width = 1 + Math.floor(rnd() * 5000), height = 1 + Math.floor(rnd() * 5000);
    const aspect = 0.2 + rnd() * 3;
    const c = centerCrop(width, height, aspect);
    assert.ok(c.left >= 0 && c.top >= 0 && c.left + c.width <= width && c.top + c.height <= height, JSON.stringify({ width, height, aspect, c }));
    assert.ok(Math.abs(c.left - (width - c.width - c.left)) <= 1, 'centrado');
    if (width / height > aspect) assert.ok(Math.abs(c.width / c.height - aspect) <= 1 / c.height + 1e-9);
  }
});

test('centerCrop de fuente más alta que el aspect: debería recortar arriba/abajo para dar 0.8', () => {
  const c = centerCrop(1000, 2000, 0.8);
  assert.ok(Math.abs(c.width / c.height - 0.8) < 0.01, `devuelve ${c.width}x${c.height} (${(c.width / c.height).toFixed(3)})`);
});

// ---------- Datos reales: recortes centrados y coherentes ----------
async function centerDiff(origPath, cropPath, offset = 0) {
  const o = sharp(origPath), meta = await o.metadata();
  const c = centerCrop(meta.width, meta.height, seq.mobile.aspect);
  const cm = await sharp(cropPath).metadata();
  const ref = await sharp(origPath).extract({ ...c, left: c.left + offset }).resize(cm.width, cm.height).removeAlpha().raw().toBuffer();
  const got = await sharp(cropPath).removeAlpha().raw().toBuffer();
  let sum = 0; for (let i = 0; i < ref.length; i++) sum += Math.abs(ref[i] - got[i]);
  return sum / ref.length;
}

test('cuadros celulares: proporción 0.8 y contenido = recorte centrado del original', async () => {
  // Primero, uno a mitad de una transición (no es marca de etapa), el de una etapa del medio y el último,
  // tomados de la secuencia real.
  const mob = frameIndices(seq, 'mobile');
  const marks = new Set(seq.stages.map((s) => s.frame - 1));
  const middle = mob.find((i) => i > mob.length / 3 && !marks.has(i));
  assert.ok(middle !== undefined, 'hace falta un cuadro celular que no sea marca de etapa');
  for (const i of [mob[0], middle, seq.stages[3].frame - 1, mob.at(-1)]) {
    const orig = pub(framePath(seq.framePath, i, seq.pad)), crop = pub(framePath(seq.mobile.framePath, i, seq.pad));
    const m = await sharp(crop).metadata();
    assert.ok(Math.abs(m.width / m.height - seq.mobile.aspect) < 0.005, `${crop} ${m.width}x${m.height}`);
    const centered = await centerDiff(orig, crop), shifted = await centerDiff(orig, crop, 40);
    assert.ok(centered < 6 && centered < shifted / 2, `diff centrado ${centered.toFixed(2)} vs corrido ${shifted.toFixed(2)}`);
  }
});

test('stills -m: proporción 0.8, centrados, y el manifiesto dice la verdad sobre las medidas', async () => {
  for (const s of seq.stages.filter((x) => x.still)) {
    const e = manifest[s.still];
    const m = await sharp(pub(e.portrait.src)).metadata();
    assert.deepEqual([m.width, m.height], [e.portrait.width, e.portrait.height]);
    assert.ok(Math.abs(m.width / m.height - seq.mobile.aspect) < 0.005);
    const centered = await centerDiff(pub(s.still), pub(e.portrait.src)), shifted = await centerDiff(pub(s.still), pub(e.portrait.src), 60);
    assert.ok(centered < 6 && centered < shifted / 2, `${s.still}: ${centered.toFixed(2)} vs ${shifted.toFixed(2)}`);
  }
});

test('images.json: cada variante existe, su ancho real coincide y están en orden creciente', async () => {
  for (const [key, e] of Object.entries(manifest)) {
    const om = await sharp(pub(key)).metadata();
    assert.deepEqual([om.width, om.height], [e.width, e.height], key);
    let prev = 0;
    for (const v of e.variants) {
      const vm = await sharp(pub(v.src)).metadata();
      assert.equal(vm.width, v.width, v.src);
      assert.ok(v.width > prev, `${key}: variantes no crecientes`); prev = v.width;
    }
    assert.equal(e.variants.at(-1).src, key, 'la última variante es el original');
  }
});

test('images.json: todos los originales de /media (*.webp) tienen entrada', async () => {
  const media = (await readdir(pub('media'))).filter((f) => f.endsWith('.webp') && !/-(640|1024|1440)\.webp$/.test(f));
  for (const f of media) assert.ok(manifest[`/media/${f}`], `/media/${f} sin entrada`);
});

test('drone-m.mp4: existe y tiene proporción 0.8 (si hay ffprobe)', async () => {
  assert.ok(await exists(pub('media/drone-m.mp4')));
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', pub('media/drone-m.mp4')], { encoding: 'utf8' }); }
  catch { return; }
  const [w, h] = out.trim().split(',').map(Number);
  assert.ok(Math.abs(w / h - seq.mobile.aspect) < 0.01, `${w}x${h}`);
});

test('images.js: srcset y smallest', () => {
  const e = manifest['/stills/s0-terreno.webp'];
  assert.equal(srcset(e), e.variants.map((v) => `${v.src} ${v.width}w`).join(', '));
  assert.equal(smallest(e), e.variants[0].src);
  assert.equal(srcset({ variants: [{ src: '/a b.webp', width: 10 }] }), '/a b.webp 10w'); // espacios rompen srcset
});

// ---------- HTML generado ----------
const html = await readFile(path.join(ROOT, 'dist/index.html'), 'utf8').catch(() => null);
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].slice(1).map((m) => [m[1], (m[2] ?? '').replace(/&amp;/g, '&')]));

test('preload celular y escritorio coinciden con lo que elige <picture> de la etapa 0', { skip: !html && 'falta dist/' }, () => {
  const preloads = [...html.matchAll(/<link rel="preload"[^>]*>/g)].map((m) => attrs(m[0]));
  const pic = html.match(/<picture[^>]*>([\s\S]*?)<\/picture>/)[1];
  const [mob, desk] = [...pic.matchAll(/<source[^>]*>/g)].map((m) => attrs(m[0]));
  const pm = preloads.find((p) => p.media === seq.mobile.media);
  const pd = preloads.find((p) => p.media === `not all and ${seq.mobile.media}`);
  assert.ok(pm && pd, 'faltan los dos preloads');
  assert.equal(mob.media, pm.media);
  assert.equal(pm.href, mob.srcset);
  assert.equal(desk.media, undefined);
  assert.equal(pd.imagesrcset, desk.srcset);
  assert.equal(pd.imagesizes, desk.sizes);
  assert.equal(pd.as, 'image'); assert.equal(pm.as, 'image');
});

test('stills 1..6 salen del HTML sin src ni srcset (solo data-*)', { skip: !html && 'falta dist/' }, () => {
  const pics = [...html.matchAll(/<picture[^>]*>([\s\S]*?)<\/picture>/g)].map((m) => m[1]);
  assert.equal(pics.length, seq.stages.filter((x) => x.still).length);
  pics.slice(1).forEach((p, i) => {
    assert.doesNotMatch(p, /\ssrcset=/, `etapa ${i + 1}`);
    assert.doesNotMatch(p.match(/<img[^>]*>/)[0], /\ssrc=/, `etapa ${i + 1}`);
    assert.match(p, /data-srcset=/);
  });
});

test('todas las URLs locales de imagen/video del HTML existen en public/', { skip: !html && 'falta dist/' }, async () => {
  const urls = new Set();
  for (const m of html.matchAll(/(?:src|href|poster|data-src)="(\/(?:stills|media|frames)[^"]+)"/g)) urls.add(m[1]);
  for (const m of html.matchAll(/(?:srcset|imagesrcset|data-srcset)="([^"]+)"/g)) m[1].split(',').forEach((c) => urls.add(c.trim().split(/\s+/)[0]));
  const missing = [];
  for (const u of urls) if (u.startsWith('/') && !(await exists(pub(u)))) missing.push(u);
  assert.deepEqual(missing, []);
});

test('<video>: el source celular va primero, con media, y hay fallback sin media', { skip: !html && 'falta dist/' }, () => {
  const v = html.match(/<video[\s\S]*?<\/video>/)[0];
  const srcs = [...v.matchAll(/<source[^>]*>/g)].map((m) => attrs(m[0]));
  assert.equal(srcs[0].src, '/media/drone-m.mp4'); assert.equal(srcs[0].media, seq.mobile.media);
  assert.equal(srcs.at(-1).media, undefined);
});
