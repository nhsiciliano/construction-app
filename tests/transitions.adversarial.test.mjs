// Tests adversariales de las transiciones con GSAP REAL (no el Proxy no-op de build-sequence.adversarial):
//  - Línea de tiempo de src/components/BuildSequence.astro: fundidos HOLD / FADE_IN / FADE_OUT y etapas con still null.
//  - Pestañas de unidades de src/pages/index.astro: showUnit, killTweensOf, clics rápidos y teclado.
// Los <script> se leen del .astro, se les quitan los tipos y se ejecutan con un DOM falso de objetos planos.
// GSAP sobre objetos sin nodeType anima propiedades directas (obj.opacity, obj.clipPath…), que alcanza para la semántica.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { rmSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import gsap from 'gsap';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const seq = JSON.parse(await readFile(path.join(ROOT, 'src/data/sequence.json'), 'utf8'));
const dir = await mkdtemp(path.join(tmpdir(), 'tr-adv-'));
// Limpieza al salir (un after() global corre antes de tiempo con --test-name-pattern).
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
// El ticker de GSAP mantiene vivo el proceso: se duerme al terminar cada test (un tween nuevo lo despierta).
const rest = () => gsap.ticker.sleep();
afterEach(rest); // también cuando un test falla antes de su cleanup
let n = 0;
const flush = async (k = 5) => { for (let i = 0; i < k; i++) await new Promise((r) => setImmediate(r)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runScript(js) {
  const file = path.join(dir, `script-${n++}.mjs`);
  await writeFile(file, js);
  await import(pathToFileURL(file).href);
}

// =====================================================================================================
// BuildSequence: línea de tiempo
// =====================================================================================================
const bsAstro = await readFile(path.join(ROOT, 'src/components/BuildSequence.astro'), 'utf8');
const framesUrl = pathToFileURL(path.join(ROOT, 'src/lib/frames.js')).href;
const bsJs = stripTypeScriptTypes(bsAstro.slice(bsAstro.lastIndexOf('<script>') + 8, bsAstro.lastIndexOf('</script>')))
  .replace(/import gsap from 'gsap';/, 'const gsap = globalThis.__gsap;')
  .replace(/import \{ ScrollTrigger \} from 'gsap\/ScrollTrigger';/, 'const ScrollTrigger = globalThis.__ST;')
  .replace(/'\.\.\/lib\/frames\.js'/, `'${framesUrl}'`);

/** Monta BuildSequence con gsap real. `stagesData` permite poner still: null en alguna etapa. */
async function mountBuild({ stagesData = seq.stages, lite = false } = {}) {
  const s = { ...seq, stages: stagesData };
  const reqs = [];
  // Emula el CSS: .build-still { opacity: 0 } y [data-still="0"] { opacity: 1 }.
  const stills = s.stages.map((st, i) => {
    const attrs = i === 0 && st.still ? { src: st.still } : {};
    return {
      opacity: i === 0 ? 1 : 0, scale: 1, style: {}, empty: !st.still,
      dataset: st.still ? { src: st.still, still: String(i) } : { still: String(i) }, // <img> vacío: sin data-src
      getAttribute: (k) => attrs[k] ?? null,
      set src(v) { attrs.src = v; reqs.push(v); }, get src() { return attrs.src; },
    };
  });
  const el = () => ({ style: {}, dataset: {}, textContent: '', hidden: false });
  const canvas = { style: {}, clientWidth: 400, clientHeight: 800, width: 0, height: 0, getContext: () => ({ drawImage() {} }) };
  const byId = { '.build-canvas': canvas };
  const root = {
    dataset: {
      sequence: JSON.stringify(s),
      stages: JSON.stringify(s.stages.map((_, i) => ({ floors: i * 6, progress: i * 15, kicker: 'k', title: 't', body: 'b', date: 'd' }))),
    },
    querySelector: (q) => byId[q] ?? el(),
    querySelectorAll: (q) => (q === '.build-still' ? stills : []),
  };
  let st;
  globalThis.__gsap = gsap;
  globalThis.__ST = { create(cfg) { st = cfg; cfg.animation.pause(0); } };
  globalThis.document = { querySelector: () => root };
  globalThis.window = { matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, devicePixelRatio: 1 };
  // Las cargas de cuadros nunca terminan: no importan para la línea de tiempo.
  globalThis.Image = class { set src(v) { this._s = v; } };
  Object.defineProperty(globalThis, 'navigator', { value: { connection: lite ? { saveData: true } : { effectiveType: '4g' } }, configurable: true, writable: true });
  await runScript(bsJs);
  await flush();
  const tl = st.animation;
  const holdMid = (k) => (k === 0 ? 0 : tl.labels[`t${k - 1}`] + 1) + 0.45 / 2;
  const at = (t) => { tl.time(t); return stills.map((x) => +x.opacity.toFixed(3)); };
  return { tl, stills, holdMid, at, reqs, canvas, cleanup: () => { gsap.killTweensOf(stills); rest(); } };
}

/** Índice de la foto que se ve arriba: la última (más arriba en el DOM) con opacidad 1 y con imagen. */
const topVisible = (stills) => { for (let i = stills.length - 1; i >= 0; i--) if (!stills[i].empty && stills[i].opacity >= 0.999) return i; return -1; };

test('timeline real: en la mitad de cada pausa solo se ve la foto de esa etapa', async () => {
  const b = await mountBuild();
  for (let k = 0; k < seq.stages.length; k++) {
    const o = b.at(b.holdMid(k));
    assert.deepEqual(o, seq.stages.map((_, j) => (j === k ? 1 : 0)), `pausa ${k}`);
  }
  b.cleanup();
});

test('timeline real: en el medio de cada transición no hay foto (se ve el canvas) y los fundidos duran 0.2 / 0.3', async () => {
  const b = await mountBuild();
  for (let i = 0; i < seq.stages.length - 1; i++) {
    const t0 = b.tl.labels[`t${i}`];
    assert.ok(b.at(t0 + 0.45).every((v) => v === 0), `transición ${i} a la mitad`);
    // FADE_OUT: a t0+0.1 la saliente está a mitad de camino; a t0+0.2 ya en 0.
    b.at(t0 + 0.1); assert.ok(b.stills[i].opacity > 0.3 && b.stills[i].opacity < 0.7, `saliente ${i}: ${b.stills[i].opacity}`);
    // FADE_IN: la entrante arranca en t0+0.7 y llega a 1 en t0+1.
    assert.equal(b.at(t0 + 0.69)[i + 1], 0, `entrante ${i + 1} antes de tiempo`);
    b.at(t0 + 0.85); assert.ok(b.stills[i + 1].opacity > 0.3 && b.stills[i + 1].opacity < 0.7, `entrante ${i + 1}: ${b.stills[i + 1].opacity}`);
  }
  b.cleanup();
});

test('timeline real: scroll hacia atrás restaura la foto de cada etapa (incluida la 0)', async () => {
  const b = await mountBuild();
  b.at(b.tl.duration());
  for (let k = seq.stages.length - 1; k >= 0; k--) {
    assert.deepEqual(b.at(b.holdMid(k)), seq.stages.map((_, j) => (j === k ? 1 : 0)), `volviendo a la pausa ${k}`);
  }
  assert.deepEqual(b.at(0), seq.stages.map((_, j) => (j === 0 ? 1 : 0)), 'progreso 0');
  b.cleanup();
});

test('timeline real (propiedad): el estado depende solo de la posición, no del camino (saltos, recarga a mitad de página)', async () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const ref = await mountBuild();
  const D = ref.tl.duration();
  for (let run = 0; run < 25; run++) {
    const b = await mountBuild(); // timeline nueva: el primer render puede ser un salto (recarga con scroll restaurado)
    for (let k = 0; k < 12; k++) {
      const t = rnd() < 0.15 ? (rnd() < 0.5 ? 0 : D) : rnd() * D;
      const got = b.at(t);
      const want = ref.at(t);
      assert.deepEqual(got, want, `corrida ${run}, salto ${k} a t=${t.toFixed(3)}`);
    }
    b.cleanup();
  }
  ref.cleanup();
});

test('modo liviano con gsap real: en cada pausa la foto de arriba es la de la etapa', async () => {
  const b = await mountBuild({ lite: true });
  assert.equal(b.canvas.style.display, 'none');
  for (let k = 0; k < seq.stages.length; k++) {
    b.at(b.holdMid(k));
    assert.equal(topVisible(b.stills), k, `pausa ${k}`);
  }
  b.cleanup();
});

test('etapa con still null (modo normal): en su pausa no hay foto encima del canvas', async () => {
  const k = 3;
  const stagesData = seq.stages.map((s, i) => (i === k ? { ...s, still: null } : s));
  const b = await mountBuild({ stagesData });
  const o = b.at(b.holdMid(k));
  assert.equal(topVisible(b.stills), -1, `pausa ${k}: ${o}`);
  // Las vecinas siguen funcionando.
  b.at(b.holdMid(k - 1)); assert.equal(topVisible(b.stills), k - 1);
  b.at(b.holdMid(k + 1)); assert.equal(topVisible(b.stills), k + 1);
  b.cleanup();
});

test('etapa con still null en modo liviano: loadStills no pide nada para ella y no tira error', async () => {
  const k = 3;
  const stagesData = seq.stages.map((s, i) => (i === k ? { ...s, still: null } : s));
  const b = await mountBuild({ stagesData, lite: true });
  assert.ok(!b.reqs.some((r) => r == null || r === 'undefined' || r === 'null'), JSON.stringify(b.reqs));
  assert.equal(b.reqs.length, seq.stages.length - 2, 'se piden las stills 1..n salvo la null');
  b.cleanup();
});

test('etapa con still null en modo liviano: en su pausa se ve la foto de la etapa ANTERIOR (sin canvas no hay nada propio)', async () => {
  // Documenta la degradación: el canvas está oculto y la <img> vacía es transparente, así que el texto dice
  // "etapa k" mientras se ve la foto de k-1. Si se decide que esto es aceptable, este test lo deja asentado.
  const k = 3;
  const stagesData = seq.stages.map((s, i) => (i === k ? { ...s, still: null } : s));
  const b = await mountBuild({ stagesData, lite: true });
  b.at(b.holdMid(k));
  assert.equal(topVisible(b.stills), k - 1);
  b.cleanup();
});

// =====================================================================================================
// Pestañas de unidades (index.astro)
// =====================================================================================================
const idxAstro = await readFile(path.join(ROOT, 'src/pages/index.astro'), 'utf8');
const idxJs = stripTypeScriptTypes(idxAstro.slice(idxAstro.lastIndexOf('<script>') + 8, idxAstro.lastIndexOf('</script>')))
  .replace(/import Lenis from 'lenis';/, 'const Lenis = globalThis.__Lenis;')
  .replace(/import gsap from 'gsap';/, 'const gsap = globalThis.__gsap;')
  .replace(/import \{ ScrollTrigger \} from 'gsap\/ScrollTrigger';/, 'const ScrollTrigger = globalThis.__ST;');
const { units } = await import(pathToFileURL(path.join(ROOT, 'src/data/content.js')).href);

class ClassList {
  constructor(...c) { this.s = new Set(c); }
  toggle(c, force) { const on = force ?? !this.s.has(c); on ? this.s.add(c) : this.s.delete(c); return on; }
  add(c) { this.s.add(c); } remove(c) { this.s.delete(c); } contains(c) { return this.s.has(c); }
}

async function mountUnits({ reduce = false } = {}) {
  const tabs = units.map((u, i) => {
    const h = {};
    const t = {
      attrs: { 'aria-selected': i === 0 ? 'true' : 'false' }, tabIndex: i === 0 ? 0 : -1, dataset: { unit: String(i) },
      setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] ?? null; },
      addEventListener(type, f) { h[type] = f; }, focus() { focused = i; },
      click: () => h.click?.({}), key: (key) => { const e = { key, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } }; h.keydown?.(e); return e; },
    };
    return t;
  });
  let focused = 0;
  const imgs = units.map((_, i) => {
    const inner = { scale: 1 };
    return { zIndex: 0, clipPath: 'none', xPercent: 0, classList: new ClassList('unit-img', ...(i === 0 ? ['is-active'] : [])), dataset: { img: String(i) }, querySelector: () => inner, inner };
  });
  const infos = units.map((_, i) => ({ hidden: i !== 0, dataset: { info: String(i) }, opacity: 1, y: 0 }));
  const all = { '.unit-tab': tabs, '.unit-img': imgs, '.unit-info': infos };
  globalThis.__gsap = gsap;
  globalThis.__ST = { create() {} };
  globalThis.__Lenis = class { on() {} raf() {} scrollTo() {} };
  globalThis.window = { matchMedia: () => ({ matches: reduce }) };
  globalThis.document = {
    querySelectorAll: (q) => all[q] ?? [],
    querySelector: () => ({ play: () => Promise.resolve(), pause() {} }),
  };
  await runScript(idxJs);
  const state = () => ({
    active: imgs.map((x, i) => (x.classList.contains('is-active') ? i : -1)).filter((i) => i >= 0),
    selected: tabs.map((t, i) => (t.getAttribute('aria-selected') === 'true' ? i : -1)).filter((i) => i >= 0),
    tabbable: tabs.map((t, i) => (t.tabIndex === 0 ? i : -1)).filter((i) => i >= 0),
    shown: infos.map((x, i) => (!x.hidden ? i : -1)).filter((i) => i >= 0),
  });
  const settle = async () => { await sleep(2200); }; // la transición más larga dura 1.6 s
  return { tabs, imgs, infos, state, settle, get focused() { return focused; }, cleanup: () => { gsap.killTweensOf([...imgs, ...imgs.map((x) => x.inner), ...infos]); rest(); } };
}

const assertSettled = (st, k, msg) => {
  assert.deepEqual(st.selected, [k], `${msg}: aria-selected`);
  assert.deepEqual(st.tabbable, [k], `${msg}: tabindex`);
  assert.deepEqual(st.shown, [k], `${msg}: tabpanel visible`);
  assert.deepEqual(st.active, [k], `${msg}: .unit-img visible (is-active)`);
};

test('pestañas: un cambio normal (esperando la transición) deja visible solo la foto nueva, sin recorte ni corrimiento', async () => {
  const u = await mountUnits();
  u.tabs[1].click();
  await u.settle();
  assertSettled(u.state(), 1, 'A→B');
  assert.equal(u.imgs[1].clipPath, 'inset(0% 0% 0% 0%)');
  assert.equal(u.imgs[1].inner.scale, 1);
  assert.equal(u.infos[1].opacity, 1);
  u.cleanup();
});

test('pestañas: A→B→A rápido (flecha abajo + flecha arriba) debe terminar con la foto A visible', async () => {
  const u = await mountUnits();
  u.tabs[0].key('ArrowDown');
  await sleep(150); // en plena cortina
  u.tabs[1].key('ArrowUp');
  await u.settle();
  assertSettled(u.state(), 0, 'A→B→A');
  u.cleanup();
});

test('pestañas: A→B→C rápido termina con C visible y una sola foto activa', async () => {
  const u = await mountUnits();
  u.tabs[1].click(); await sleep(100);
  u.tabs[2].click();
  await u.settle();
  assertSettled(u.state(), 2, 'A→B→C');
  u.cleanup();
});

test('pestañas (propiedad): cualquier secuencia de clics rápidos termina con exactamente la pestaña final visible', async () => {
  let seed = 3;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const failures = [];
  for (let run = 0; run < 4; run++) {
    const u = await mountUnits();
    const path_ = [0];
    for (let k = 0; k < 5; k++) {
      const i = Math.floor(rnd() * units.length);
      u.tabs[i].click(); path_.push(i);
      await sleep(Math.floor(rnd() * 400));
    }
    await u.settle();
    const st = u.state();
    const last = path_.at(-1);
    if (JSON.stringify(st.active) !== JSON.stringify([last])) failures.push(`${path_.join('→')}: activas ${JSON.stringify(st.active)}`);
    u.cleanup();
  }
  assert.deepEqual(failures, []);
});

test('pestañas con prefers-reduced-motion: cambio directo y sin tweens pendientes', async () => {
  const u = await mountUnits({ reduce: true });
  u.tabs[2].click();
  assertSettled(u.state(), 2, 'reduce A→C (sincrónico)');
  assert.equal(gsap.getTweensOf([...u.imgs, ...u.infos]).length, 0);
  u.tabs[0].click(); u.tabs[3].click(); u.tabs[0].click();
  assertSettled(u.state(), 0, 'reduce ida y vuelta');
  u.cleanup();
});

test('pestañas: teclado con flechas (con vuelta), Inicio y Fin; mueve el foco y hace preventDefault', async () => {
  const u = await mountUnits({ reduce: true });
  const L = units.length;
  assert.ok(u.tabs[0].key('ArrowUp').defaultPrevented); assert.equal(u.focused, L - 1); assertSettled(u.state(), L - 1, 'ArrowUp desde 0');
  u.tabs[L - 1].key('ArrowRight'); assert.equal(u.focused, 0); assertSettled(u.state(), 0, 'ArrowRight desde el último');
  u.tabs[0].key('End'); assertSettled(u.state(), L - 1, 'End');
  u.tabs[L - 1].key('Home'); assertSettled(u.state(), 0, 'Home');
  u.tabs[0].key('ArrowLeft'); assertSettled(u.state(), L - 1, 'ArrowLeft desde 0');
  const e = u.tabs[L - 1].key('Tab');
  assert.equal(e.defaultPrevented, false, 'Tab no se intercepta');
  const e2 = u.tabs[L - 1].key('Enter');
  assert.equal(e2.defaultPrevented, false);
  assertSettled(u.state(), L - 1, 'teclas ajenas no cambian nada');
  u.cleanup();
});

test('pestañas: clic en la pestaña ya activa no hace nada (ni oculta la foto)', async () => {
  const u = await mountUnits();
  u.tabs[0].click();
  await sleep(50);
  assertSettled(u.state(), 0, 'clic en la activa');
  u.cleanup();
});
