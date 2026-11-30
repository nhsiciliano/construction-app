// Reglas de la secuencia de cuadros, compartidas por el navegador y por
// scripts/optimize-images.mjs para que ambos usen exactamente el mismo subconjunto.

/** Ruta de un cuadro (índice desde 0) según el patrón `/x/f_{n}.ext`. */
export const framePath = (pattern, i, pad) => pattern.replace('{n}', String(i + 1).padStart(pad, '0'));

/**
 * Índices (desde 0) de los cuadros que usa cada variante.
 * En celular se toma 1 de cada `mobile.step` cuadros, más los cuadros donde termina cada etapa.
 */
export function frameIndices(seq, variant) {
  const all = Array.from({ length: seq.frameCount }, (_, i) => i);
  if (variant !== 'mobile') return all;
  let step = seq.mobile?.step;
  if (!Number.isInteger(step) || step < 1) {
    console.warn(`sequence.json: mobile.step inválido (${step}); se usan todos los cuadros`);
    step = 1;
  }
  const marks = new Set(seq.stages.map((s) => s.frame - 1));
  return all.filter((i) => i % step === 0 || marks.has(i));
}

/** Recorte centrado de un ancho×alto a la proporción `aspect` (ancho/alto), recortando a los lados o arriba y abajo. */
export function centerCrop(width, height, aspect) {
  if (width / height > aspect) {
    const w = Math.round(height * aspect);
    return { left: Math.round((width - w) / 2), top: 0, width: w, height };
  }
  const h = Math.round(width / aspect);
  return { left: 0, top: Math.round((height - h) / 2), width, height: h };
}
