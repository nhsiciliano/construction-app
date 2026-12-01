// Tests adversariales de scripts/optimize-images.mjs sobre fixtures chicas en un directorio temporal.
// El script calcula ROOT desde su propia ubicación, así que se copia junto con src/lib/frames.js y una
// sequence.json reducida; node_modules es un symlink al del repo. Nunca toca public/ del repo.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, copyFile, writeFile, readFile, symlink, readdir, stat, chmod, utimes, rm, unlink } from 'node:fs/promises';
import { spawnSync, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { frameIndices } from '../src/lib/frames.js';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const hasFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
const SAFE_PATH = '/usr/bin:/bin'; // sin ffmpeg (está en /opt/homebrew/bin)

const SEQ = {
  frameCount: 7, framePath: '/frames/f_{n}.webp', framePathAvif: '/frames-avif/f_{n}.avif', pad: 4,
  mobile: { media: '(max-aspect-ratio: 4/5)', aspect: 0.8, step: 2, framePath: '/frames-mobile/f_{n}.avif' },
  stages: [{ id: 'a', frame: 1, still: '/stills/a.webp' }, { id: 'b', frame: 4, still: '/stills/b.webp' }, { id: 'c', frame: 7, still: '/stills/c.webp' }],
};

/** Imagen con una franja vertical brillante en el centro exacto (para verificar el centrado). */
const img = (w, h, out) => sharp({ create: { width: w, height: h, channels: 3, background: '#202020' } })
  .composite([{ input: { create: { width: 2, height: h, channels: 3, background: '#ffffff' } }, left: Math.floor(w / 2) - 1, top: 0 }])
  .webp().toFile(out);

// Limpieza: se quita primero el symlink a node_modules para no tocar nunca el del repo.
const roots = [];
after(async () => { for (const r of roots) { await unlink(path.join(r, 'node_modules')).catch(() => {}); await rm(r, { recursive: true, force: true }); } });

async function fixture({ video = hasFfmpeg } = {}) {
  const root = await mkdtemp(path.join(tmpdir(), 'optimg-adv-'));
  roots.push(root);
  const p = (...x) => path.join(root, ...x);
  for (const d of ['scripts', 'src/lib', 'src/data', 'public/frames', 'public/stills', 'public/media']) await mkdir(p(d), { recursive: true });
  await copyFile(path.join(REPO, 'scripts/optimize-images.mjs'), p('scripts/optimize-images.mjs'));
  await copyFile(path.join(REPO, 'src/lib/frames.js'), p('src/lib/frames.js'));
  await copyFile(path.join(REPO, 'package.json'), p('package.json'));
  await symlink(path.join(REPO, 'node_modules'), p('node_modules'));
  await writeFile(p('src/data/sequence.json'), JSON.stringify(SEQ));
  for (let i = 1; i <= SEQ.frameCount; i++) await img(320, 180, p(`public/frames/f_${String(i).padStart(4, '0')}.webp`));
  for (const s of SEQ.stages) await img(2000, 1131, p('public', s.still));
  await img(1600, 900, p('public/media/gym.webp'));
  await img(500, 300, p('public/media/tiny.webp'));          // más chica que todos los anchos
  await img(1200, 800, p('public/media/piso-42.webp'));       // original legítimo con sufijo numérico
  await img(1200, 800, p('public/media/vista-m.webp'));       // original legítimo terminado en -m
  if (video) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=10', '-t', '1', '-pix_fmt', 'yuv420p', p('public/media/drone.mp4')]);
  return { root, p };
}

function run(root, { args = [], PATH = process.env.PATH } = {}) {
  const r = spawnSync(process.execPath, [path.join(root, 'scripts/optimize-images.mjs'), ...args], { cwd: root, env: { ...process.env, PATH }, encoding: 'utf8' });
  const m = r.stdout.match(/listo: (\d+) archivos generados, (\d+) sin cambios/);
  return { ...r, written: m && +m[1], skipped: m && +m[2] };
}

const manifestOf = async (p) => JSON.parse(await readFile(p('src/data/images.json'), 'utf8'));
const ls = async (dir) => (await readdir(dir)).sort();

test('genera exactamente el subconjunto celular y todos los AVIF de escritorio', async () => {
  const { root, p } = await fixture({ video: false });
  const r = run(root, { PATH: SAFE_PATH });
  assert.equal(r.status, 0, r.stderr);
  assert.equal((await ls(p('public/frames-avif'))).length, SEQ.frameCount);
  const want = frameIndices(SEQ, 'mobile').map((i) => `f_${String(i + 1).padStart(4, '0')}.avif`);
  assert.deepEqual(await ls(p('public/frames-mobile')), want);
});

test('recortes celulares (cuadros y stills) centrados: la franja central queda en el centro', async () => {
  const { root, p } = await fixture({ video: false });
  assert.equal(run(root, { PATH: SAFE_PATH }).status, 0);
  for (const f of [p('public/frames-mobile/f_0001.avif'), p('public/stills/a-m.webp')]) {
    const { data, info } = await sharp(f).greyscale().raw().toBuffer({ resolveWithObject: true });
    const row = Array.from(data.subarray(0, info.width));
    const bright = row.map((v, x) => (v > 128 ? x : -1)).filter((x) => x >= 0);
    const mid = bright.reduce((a, b) => a + b, 0) / bright.length;
    assert.ok(Math.abs(mid - (info.width - 1) / 2) <= 1.5, `${f}: franja en x=${mid}, ancho ${info.width}`);
    assert.ok(Math.abs(info.width / info.height - 0.8) < 0.01);
  }
});

test('idempotente: la segunda corrida no genera nada y el manifiesto es idéntico', async () => {
  const { root, p } = await fixture();
  const a = run(root); assert.equal(a.status, 0, a.stderr);
  const m1 = await readFile(p('src/data/images.json'), 'utf8');
  const b = run(root); assert.equal(b.status, 0, b.stderr);
  assert.equal(b.written, 0, b.stdout);
  assert.equal(await readFile(p('src/data/images.json'), 'utf8'), m1);
});

test('--force regenera todo', async () => {
  const { root } = await fixture({ video: false });
  const a = run(root, { PATH: SAFE_PATH });
  const b = run(root, { args: ['--force'], PATH: SAFE_PATH });
  assert.equal(b.skipped, 0); assert.equal(b.written, a.written + a.skipped);
});

test('no usa derivados como originales (corriendo dos veces)', async () => {
  const { root, p } = await fixture({ video: false });
  run(root, { PATH: SAFE_PATH }); run(root, { PATH: SAFE_PATH });
  const media = await ls(p('public/media'));
  // Cada archivo es un original del fixture o una variante directa de uno (nunca variante de una variante).
  const originals = ['gym', 'tiny', 'piso-42', 'vista-m'];
  const allowed = (f) => originals.some((o) => f === `${o}.webp` || new RegExp(`^${o}-(640|1024|1440|m)\\.webp$`).test(f));
  assert.deepEqual(media.filter((f) => !allowed(f)), [], media.join(' '));
  const keys = Object.keys(await manifestOf(p));
  assert.ok(!keys.some((k) => /-(640|1024|1440)\.webp$/.test(k)), keys.join(' '));
});

test('originales legítimos con sufijo "-42" o "-m" no se ignoran en silencio', async () => {
  const { root, p } = await fixture({ video: false });
  run(root, { PATH: SAFE_PATH });
  const m = await manifestOf(p);
  const missing = ['/media/piso-42.webp', '/media/vista-m.webp'].filter((k) => !m[k]);
  assert.deepEqual(missing, []);
});

test('sin ffmpeg: advierte, sale con 0 y escribe el manifiesto', { skip: !hasFfmpeg && 'hace falta ffmpeg para crear el mp4 de fixture' }, async () => {
  const { root, p } = await fixture({ video: true });
  const r = run(root, { PATH: SAFE_PATH });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /no se pudo generar/);
  assert.ok((await manifestOf(p))['/media/gym.webp']);
  assert.ok(!(await ls(p('public/media'))).includes('drone-m.mp4'));
});

test('ffmpeg que falla a mitad deja un drone-m.mp4 parcial que la próxima corrida considera "al día"', { skip: !hasFfmpeg && 'sin ffmpeg' }, async () => {
  const { root, p } = await fixture({ video: true });
  const bin = path.join(root, 'fakebin');
  await mkdir(bin);
  // ffmpeg falso: escribe basura en el archivo de salida (último argumento) y falla, como un encode interrumpido
  await writeFile(path.join(bin, 'ffmpeg'), '#!/bin/sh\nfor a; do out="$a"; done\nprintf garbage > "$out"\nexit 1\n');
  await chmod(path.join(bin, 'ffmpeg'), 0o755);
  const a = run(root, { PATH: `${bin}:${SAFE_PATH}` });
  assert.equal(a.status, 0);
  const b = run(root); // ahora con el ffmpeg real
  const size = (await stat(p('public/media/drone-m.mp4'))).size;
  let valid = true;
  try { execFileSync('ffprobe', ['-v', 'error', p('public/media/drone-m.mp4')], { stdio: 'pipe' }); } catch { valid = false; }
  assert.ok(valid, `drone-m.mp4 sigue corrupto (${size} bytes) tras una corrida con ffmpeg real.\n1a corrida (ffmpeg falló): ${a.stdout.trim()}\n2a corrida: ${b.stdout.trim()}`);
});

test('cambiar mobile.aspect en sequence.json (sin --force): el manifiesto debe describir los archivos reales', async () => {
  const { root, p } = await fixture({ video: false });
  run(root, { PATH: SAFE_PATH });
  await writeFile(p('src/data/sequence.json'), JSON.stringify({ ...SEQ, mobile: { ...SEQ.mobile, aspect: 0.5625 } }));
  run(root, { PATH: SAFE_PATH });
  const e = (await manifestOf(p))['/stills/a.webp'];
  const real = await sharp(p('public', e.portrait.src)).metadata();
  const frame = await sharp(p('public/frames-mobile/f_0001.avif')).metadata();
  assert.equal(real.width, e.portrait.width, 'el manifiesto describe el archivo real');
  // El cuadro mide 180 px de alto: el ancho entero redondeado admite ±1 px de diferencia con 0.5625.
  assert.ok(Math.abs(frame.width - frame.height * 0.5625) <= 1, `cuadro ${frame.width}x${frame.height}`);
});

test('un original reemplazado por otro con mtime más viejo (cp -p, unzip, rsync -t) se regenera', async () => {
  const { root, p } = await fixture({ video: false });
  run(root, { PATH: SAFE_PATH });
  const src = p('public/media/gym.webp');
  await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#ff0000' } }).webp().toFile(src);
  const old = new Date('2020-01-01'); await utimes(src, old, old);
  run(root, { PATH: SAFE_PATH });
  const { dominant } = await sharp(p('public/media/gym-640.webp')).stats();
  assert.ok(dominant.r > 200 && dominant.g < 60, `gym-640.webp sigue con el contenido viejo: ${JSON.stringify(dominant)}`);
});

test('etapa con still: null: sale con 0, no la incluye en el manifiesto ni genera variantes, y las demás sí', async () => {
  const { root, p } = await fixture({ video: false });
  const seqNull = { ...SEQ, stages: SEQ.stages.map((s) => (s.id === 'b' ? { ...s, still: null } : s)) };
  await writeFile(p('src/data/sequence.json'), JSON.stringify(seqNull));
  const r = run(root, { PATH: SAFE_PATH });
  assert.equal(r.status, 0, r.stderr);
  const m = await manifestOf(p);
  assert.ok(!('null' in m) && !('/stills/b.webp' in m), Object.keys(m).join(', '));
  assert.ok(m['/stills/a.webp'] && m['/stills/c.webp']);
  const stills = await ls(p('public/stills'));
  assert.deepEqual(stills.filter((f) => f.startsWith('b-')), [], stills.join(', '));
  assert.ok(stills.includes('c-m.webp') && stills.includes('a-1280.webp'), stills.join(', '));
  // La marca de la etapa sin foto igual tiene su cuadro celular.
  const want = frameIndices(seqNull, 'mobile').map((i) => `f_${String(i + 1).padStart(4, '0')}.avif`);
  assert.deepEqual(await ls(p('public/frames-mobile')), want);
});
