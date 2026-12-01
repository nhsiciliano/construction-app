// Tests adversariales del <script> de src/components/BuildSequence.astro.
// El script se lee del .astro (no se copia), se le quitan los tipos con node:module y se ejecuta
// con un DOM, matchMedia, navigator e Image falsos. Image dispara onload/onerror de forma asíncrona
// y solo cuando el test lo decide, para poder intercalar giros de pantalla con cargas pendientes.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { frameIndices, framePath } from '../src/lib/frames.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const seq = JSON.parse(await readFile(path.join(ROOT, 'src/data/sequence.json'), 'utf8'));
const astro = await readFile(path.join(ROOT, 'src/components/BuildSequence.astro'), 'utf8');
const scriptTs = astro.slice(astro.lastIndexOf('<script>') + 8, astro.lastIndexOf('</script>'));
const framesUrl = pathToFileURL(path.join(ROOT, 'src/lib/frames.js')).href;
const js = stripTypeScriptTypes(scriptTs)
  .replace(/import gsap from 'gsap';/, 'const gsap = globalThis.__gsap;')
  .replace(/import \{ ScrollTrigger \} from 'gsap\/ScrollTrigger';/, 'const ScrollTrigger = globalThis.__ST;')
  .replace(/'\.\.\/lib\/frames\.js'/, `'${framesUrl}'`);
const dir = await mkdtemp(path.join(tmpdir(), 'bs-adv-'));
after(() => rm(dir, { recursive: true, force: true }));
let n = 0;

const flush = async (k = 5) => { for (let i = 0; i < k; i++) await new Promise((r) => setImmediate(r)); };

/** Monta el entorno falso y ejecuta el script. Devuelve controles para el test. */
async function mount({ portrait = false, saveData = false, effectiveType = '4g' } = {}) {
  const log = []; // todas las peticiones de red, en orden: 'frame:<url>' | 'still:<url>' | 'srcset:<v>'
  const images = [];
  class FakeImage {
    constructor() { this.width = 1280; this.height = 720; this.settled = false; images.push(this); }
    set src(v) { this._src = v; log.push(`frame:${v}`); }
    get src() { return this._src; }
  }
  const el = () => ({ style: {}, dataset: {}, textContent: '', hidden: false });
  const stills = seq.stages.map((s, i) => {
    const attrs = i === 0 ? { src: s.still } : {};
    return {
      style: {}, dataset: { src: s.still, still: String(i) },
      getAttribute: (k) => attrs[k] ?? null,
      set src(v) { attrs.src = v; log.push(`still:${v}`); },
      get src() { return attrs.src; },
    };
  });
  const sources = seq.stages.flatMap((s, i) => (i === 0 || !s.still ? [] : [`${s.still}-m`, `${s.still}-set`]).map((v) => {
    const node = { dataset: { srcset: v }, removeAttribute: (k) => { if (k === 'data-srcset') delete node.dataset.srcset; } };
    Object.defineProperty(node, 'srcset', { set: (x) => log.push(`srcset:${x}`) });
    return node;
  }));
  const loadLabel = el(), loading = el();
  let draws = 0;
  const canvas = { style: {}, clientWidth: 400, clientHeight: 800, width: 0, height: 0, getContext: () => ({ drawImage: () => draws++ }) };
  const byId = { '.build-canvas': canvas, '[data-load]': loadLabel, '.build-loading': loading };
  const root = {
    dataset: {
      sequence: JSON.stringify(seq),
      stages: JSON.stringify(seq.stages.map((_, i) => ({ floors: i * 6, progress: i * 15, kicker: 'k', title: 't', body: 'b', date: 'd' }))),
    },
    querySelector: (s) => byId[s] ?? el(),
    querySelectorAll: (s) => (s === '.build-still' ? stills : s === 'source[data-srcset]' ? sources.filter((x) => x.dataset.srcset !== undefined) : []),
  };
  const mql = { matches: portrait, listeners: [], addEventListener(t, f) { this.listeners.push(f); } };
  const chain = new Proxy({}, { get: (_, k) => (k === 'labels' ? {} : k === 'duration' ? () => 10 : () => chain) });
  globalThis.__gsap = { registerPlugin() {}, timeline: () => chain, to() {}, fromTo() {} };
  globalThis.__ST = { create() {} };
  globalThis.document = { querySelector: () => root };
  globalThis.window = { matchMedia: () => mql, addEventListener() {}, devicePixelRatio: 2 };
  globalThis.Image = FakeImage;
  Object.defineProperty(globalThis, 'navigator', { value: { connection: { saveData, effectiveType } }, configurable: true, writable: true });

  const file = path.join(dir, `script-${n++}.mjs`);
  await writeFile(file, js);
  await import(pathToFileURL(file).href);
  await flush();

  const pending = () => images.filter((im) => im._src && !im.settled);
  /** Resuelve las cargas pendientes (una ronda). `fail(url)` decide cuáles fallan. */
  async function step(fail = () => false, which = pending()) {
    for (const im of which) {
      im.settled = true;
      setImmediate(() => (fail(im._src) ? im.onerror?.() : im.onload?.()));
    }
    await flush();
  }
  async function drain(fail) { for (let r = 0; r < 500 && pending().length; r++) await step(fail); }
  function rotate(toPortrait) { mql.matches = toPortrait; mql.listeners.forEach((f) => f({ matches: toPortrait })); }
  const frameReqs = () => log.filter((l) => l.startsWith('frame:')).map((l) => l.slice(6));
  return { log, pending, step, drain, rotate, frameReqs, loadLabel, loading, get draws() { return draws; } };
}

const dupes = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);
const expected = (pattern, variant) => frameIndices(seq, variant).map((i) => framePath(pattern, i, seq.pad));

test('escritorio: pide cada cuadro AVIF exactamente una vez y llega a 100%', async () => {
  const s = await mount({ portrait: false });
  await s.drain();
  const reqs = s.frameReqs();
  assert.deepEqual(dupes(reqs), []);
  assert.deepEqual([...reqs].sort(), expected(seq.framePathAvif, 'desktop').sort());
  assert.equal(s.loadLabel.textContent, '100');
});

test('celular: pide exactamente el subconjunto de frameIndices(mobile) en /frames-mobile', async () => {
  const s = await mount({ portrait: true });
  await s.drain();
  const reqs = s.frameReqs();
  assert.deepEqual(dupes(reqs), []);
  assert.deepEqual([...reqs].sort(), expected(seq.mobile.framePath, 'mobile').sort());
  assert.equal(s.loadLabel.textContent, '100');
});

test('sin AVIF: el primer cuadro falla y todo el resto baja en WebP original, sin repetir', async () => {
  const s = await mount({ portrait: false });
  await s.drain((u) => u.endsWith('.avif'));
  const reqs = s.frameReqs();
  assert.equal(reqs.filter((u) => u.endsWith('.avif')).length, 1, 'solo el sondeo inicial es AVIF');
  const webp = reqs.filter((u) => u.endsWith('.webp'));
  assert.deepEqual(dupes(webp), []);
  assert.deepEqual([...webp].sort(), expected(seq.framePath, 'desktop').sort());
});

test('stills 1..6 no se piden antes de terminar la pasada gruesa', async () => {
  const s = await mount({ portrait: false });
  // Solo el primer cuadro resuelto: todavía no debe haber ningún still ni srcset
  await s.step();
  assert.deepEqual(s.log.filter((l) => !l.startsWith('frame:')), []);
  await s.drain();
  const firstStill = s.log.findIndex((l) => !l.startsWith('frame:'));
  const coarse = Math.floor((seq.frameCount - 1) / 4);
  const framesBefore = s.log.slice(0, firstStill).filter((l) => l.startsWith('frame:')).length;
  assert.ok(framesBefore >= 1 + coarse, `stills pedidos tras ${framesBefore} cuadros, se esperaban >= ${1 + coarse}`);
  assert.equal(s.log.filter((l) => l.startsWith('still:')).length, seq.stages.slice(1).filter((x) => x.still).length);
  assert.equal(s.log.filter((l) => l.startsWith('srcset:')).length, seq.stages.slice(1).filter((x) => x.still).length * 2);
});

test('modo liviano (saveData / 2g): cero cuadros y stills inmediatos', async () => {
  for (const opts of [{ saveData: true }, { effectiveType: '2g' }, { effectiveType: 'slow-2g' }]) {
    const s = await mount({ portrait: false, ...opts });
    await s.drain();
    assert.deepEqual(s.frameReqs(), [], JSON.stringify(opts));
    assert.equal(s.log.filter((l) => l.startsWith('still:')).length, seq.stages.slice(1).filter((x) => x.still).length);
  }
});

test('giro en medio de loadAll: las cargas viejas no cuentan y cada cuadro de escritorio se pide una vez', async () => {
  const s = await mount({ portrait: true });
  await s.step(); // primer cuadro celular
  await s.step(); // un lote grueso
  const old = s.pending(); // lote celular en vuelo
  assert.ok(old.length > 0);
  s.rotate(false);
  // Se resuelve todo lo nuevo antes que lo viejo
  const isOld = (im) => old.includes(im);
  for (let r = 0; r < 500; r++) {
    const fresh = s.pending().filter((im) => !isOld(im));
    if (!fresh.length) break;
    await s.step(() => false, fresh);
  }
  await s.step(() => false, old); // las respuestas de la generación vieja llegan tarde
  await s.drain();
  const desk = s.frameReqs().filter((u) => u.startsWith('/frames-avif/'));
  assert.deepEqual(dupes(desk), []);
  assert.deepEqual([...desk].sort(), expected(seq.framePathAvif, 'desktop').sort());
  assert.equal(s.loadLabel.textContent, '100', 'el % no debe incluir cargas de la generación vieja');
});

test('giro mientras carga el PRIMER cuadro: no debe desactivar AVIF ni duplicar descargas', async () => {
  const s = await mount({ portrait: true });
  assert.equal(s.pending().length, 1); // primer cuadro celular en vuelo
  s.rotate(false); // girar antes de que llegue
  await s.drain(); // todo responde OK
  const reqs = s.frameReqs();
  const metrics = {
    total: reqs.length,
    webp: reqs.filter((u) => u.endsWith('.webp')).length,
    avif: reqs.filter((u) => u.endsWith('.avif')).length,
    duplicadas: dupes(reqs).length,
    etiqueta: s.loadLabel.textContent,
  };
  assert.deepEqual(metrics, { total: seq.frameCount + 1, webp: 0, avif: seq.frameCount + 1, duplicadas: 0, etiqueta: '100' });
});

test('giro horizontal→vertical no cambia de juego (los cuadros completos sirven)', async () => {
  const s = await mount({ portrait: false });
  await s.step();
  s.rotate(true);
  await s.drain();
  const reqs = s.frameReqs();
  assert.ok(reqs.every((u) => u.startsWith('/frames-avif/')));
  assert.deepEqual(dupes(reqs), []);
});
