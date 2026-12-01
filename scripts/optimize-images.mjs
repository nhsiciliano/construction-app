// Genera las versiones optimizadas de imágenes y video a partir de los originales de /public.
// Los originales no se tocan. Uso: npm run images  (o  npm run images -- --force  para regenerar todo)
//
//  - Cuadros del timelapse: AVIF para escritorio (/frames-avif) y recorte vertical para celular (/frames-mobile).
//  - Imágenes de etapa (/stills): 1280 y 1920 px de ancho + recorte vertical "-m" para celular.
//  - Imágenes de contenido (/media/*.webp): 640, 1024 y 1440 px de ancho.
//  - Video (/media/*.mp4): recorte vertical "-m" para celular (requiere ffmpeg).
//  - Escribe src/data/images.json con medidas y variantes para armar srcset en las páginas.
//
// Qué se regenera: cada salida guarda en src/data/images-cache.json un hash del contenido del original y de los
// parámetros con que se generó (proporción, calidad, ancho…). Si cambia cualquiera de los dos, se vuelve a generar.
// Cada salida se escribe primero a un temporal y se renombra al terminar, así un error nunca deja un archivo a medias.

import sharp from 'sharp';
import { readFile, writeFile, mkdir, readdir, rename, rm, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { frameIndices, framePath, centerCrop } from '../src/lib/frames.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const CACHE_FILE = path.join(ROOT, 'src/data/images-cache.json');
const FORCE = process.argv.includes('--force');
const pub = (p) => path.join(PUBLIC, p);
const seq = JSON.parse(await readFile(path.join(ROOT, 'src/data/sequence.json'), 'utf8'));

const AVIF = { quality: 50, effort: 6 };
const WEBP = { quality: 78, effort: 6 };
const STILL_WIDTHS = [1280, 1920];
const MEDIA_WIDTHS = [640, 1024, 1440];
const VIDEO = { crf: 27, preset: 'slow' };

// ---------- Caché: hash(original) + parámetros por salida ----------
const oldCache = await readFile(CACHE_FILE, 'utf8').then(JSON.parse).catch(() => ({}));
const newCache = {};
const hashes = new Map();
const sha1 = (data) => createHash('sha1').update(data).digest('hex');
function sourceHash(src) {
  if (!hashes.has(src)) hashes.set(src, readFile(src).then(sha1));
  return hashes.get(src);
}
const exists = (p) => access(p).then(() => true, () => false);

let written = 0, skipped = 0;

/** Genera `out` desde `src` con `build(tmp)` salvo que ya exista con el mismo original y los mismos parámetros. */
async function emit(src, out, params, build) {
  const key = sha1((await sourceHash(src)) + JSON.stringify(params));
  const rel = path.relative(PUBLIC, out);
  if (!FORCE && oldCache[rel] === key && (await exists(out))) {
    newCache[rel] = key; skipped++; return;
  }
  await mkdir(path.dirname(out), { recursive: true });
  const tmp = `${out}.tmp-${process.pid}`;
  try {
    await build(tmp);
    await rename(tmp, out);
  } catch (e) {
    await rm(tmp, { force: true });
    throw e;
  }
  newCache[rel] = key; written++;
}

/** Ejecuta `fn` sobre `items` con concurrencia limitada. */
async function pool(items, fn, size = Math.max(2, availableParallelism() - 1)) {
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) await fn(items[next++]);
  }));
}

/** Borra de un directorio que maneja solo este script los archivos que ya no corresponden (p. ej. si cambió `step`). */
async function prune(dirPattern, keep) {
  const dir = pub(path.dirname(dirPattern));
  if (dir === pub(path.dirname(seq.framePath))) throw new Error(`${dirPattern}: no puede estar en la carpeta de los originales`);
  const wanted = new Set(keep.map((i) => path.basename(framePath(dirPattern, i, seq.pad))));
  for (const f of await readdir(dir).catch(() => [])) if (!wanted.has(f)) await rm(path.join(dir, f), { force: true });
}

// ---------- Cuadros del timelapse ----------
async function frames() {
  const desktop = frameIndices(seq, 'desktop');
  const mobileList = frameIndices(seq, 'mobile');
  const mobile = new Set(mobileList);
  await pool(desktop, async (i) => {
    const src = pub(framePath(seq.framePath, i, seq.pad));
    await emit(src, pub(framePath(seq.framePathAvif, i, seq.pad)), { kind: 'frame', AVIF },
      (out) => sharp(src).avif(AVIF).toFile(out));
    if (mobile.has(i)) {
      await emit(src, pub(framePath(seq.mobile.framePath, i, seq.pad)), { kind: 'frame-m', aspect: seq.mobile.aspect, AVIF },
        async (out) => {
          const { width, height } = await sharp(src).metadata();
          await sharp(src).extract(centerCrop(width, height, seq.mobile.aspect)).avif(AVIF).toFile(out);
        });
    }
  });
  await prune(seq.framePathAvif, desktop);
  await prune(seq.mobile.framePath, mobileList);
  console.log(`cuadros: ${desktop.length} escritorio, ${mobileList.length} celular`);
}

// ---------- Imágenes con anchos alternativos ----------
const withSuffix = (p, suffix) => p.replace(/\.(webp|mp4)$/, `-${suffix}.$1`);

/**
 * Un archivo es derivado solo si tiene uno de los sufijos exactos que genera este script Y existe su original
 * (gym-640.webp ← gym.webp). Así `piso-42.webp` o `vista-m.webp` sin original se tratan como originales.
 */
function isDerived(file, files) {
  const m = file.match(new RegExp(`^(.+)-(${[...STILL_WIDTHS, ...MEDIA_WIDTHS].join('|')}|m)\\.(webp|mp4)$`));
  return !!m && files.has(`${m[1]}.${m[3]}`);
}

async function responsive(publicPath, widths, { portrait = false } = {}) {
  const src = pub(publicPath);
  const { width, height } = await sharp(src).metadata();
  const entry = { width, height, variants: [] };
  for (const w of widths.filter((w) => w < width)) {
    const p = withSuffix(publicPath, w);
    await emit(src, pub(p), { kind: 'resize', w, WEBP }, (out) => sharp(src).resize(w).webp(WEBP).toFile(out));
    entry.variants.push({ src: p, width: w });
  }
  entry.variants.push({ src: publicPath, width });
  if (portrait) {
    const crop = centerCrop(width, height, seq.mobile.aspect);
    const p = withSuffix(publicPath, 'm');
    await emit(src, pub(p), { kind: 'crop', aspect: seq.mobile.aspect, WEBP }, (out) => sharp(src).extract(crop).webp(WEBP).toFile(out));
    entry.portrait = { src: p, width: crop.width, height: crop.height };
  }
  return entry;
}

// ---------- Video ----------
async function videos(files) {
  const a = seq.mobile.aspect;
  for (const f of files.filter((f) => f.endsWith('.mp4'))) {
    const src = pub(`media/${f}`);
    // Recorte centrado a la proporción `a`, a los lados o arriba y abajo según el video; medidas pares para H.264.
    const crop = `crop='trunc(min(iw,ih*${a})/2)*2':'trunc(min(ih,iw/${a})/2)*2'`;
    await emit(src, pub(`media/${withSuffix(f, 'm')}`), { kind: 'video-m', aspect: a, VIDEO }, (out) => promisify(execFile)('ffmpeg', [
      '-y', '-loglevel', 'error', '-i', src, '-vf', crop,
      '-c:v', 'libx264', '-preset', VIDEO.preset, '-crf', String(VIDEO.crf), '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart', '-an', '-f', 'mp4', out,
    ])).catch((e) => console.warn(`video ${f}: no se pudo generar (¿ffmpeg instalado?)`, e.message));
  }
}

// ---------- Main ----------
const manifest = {};
await frames();
// Una etapa con `still: null` no tiene foto nítida: queda el cuadro del video.
for (const s of seq.stages) if (s.still) manifest[s.still] = await responsive(s.still, STILL_WIDTHS, { portrait: true });

const all = (await readdir(pub('media'))).filter((f) => !f.includes('.tmp-')).sort();
const names = new Set(all);
const originals = all.filter((f) => !isDerived(f, names));
for (const f of originals.filter((f) => f.endsWith('.webp'))) manifest[`/media/${f}`] = await responsive(`/media/${f}`, MEDIA_WIDTHS);
await videos(originals);

await writeFile(path.join(ROOT, 'src/data/images.json'), JSON.stringify(manifest, null, 2) + '\n');
await writeFile(CACHE_FILE, JSON.stringify(Object.fromEntries(Object.entries(newCache).sort()), null, 2) + '\n');
console.log(`listo: ${written} archivos generados, ${skipped} sin cambios → src/data/images.json`);
