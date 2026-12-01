// Formato de números para la página (es-AR: punto de miles, coma decimal).
const num = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

export const n = (v: number) => num.format(v);
export const usd = (v: number) => `USD ${num.format(v)}`;
export const m2 = (v: number) => `${num.format(v)} m²`;
/** Siempre con un decimal, para columnas de superficies (21,0 m² junto a 68,2 m²). */
const dec1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const m2d = (v: number) => `${dec1.format(v)} m²`;
/** "2028-12" → "Diciembre 2028" */
export const mes = (ym: string) => {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) throw new Error(`mes(): fecha inválida "${ym}" (se espera AAAA-MM)`);
  const [y, m] = ym.split('-').map(Number);
  const s = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(' de ', ' ');
  return s[0].toUpperCase() + s.slice(1);
};
