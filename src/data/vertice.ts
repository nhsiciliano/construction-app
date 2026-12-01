// Datos del proyecto: ficha, desarrolladora, contacto, tipologías, precios y formas de pago.
// Datos FICTICIOS para VÉRTICE PREMIUM · Puerto Madero (proyecto de portfolio).
// Desarrolladora, estudio, teléfonos, dirección y precios son inventados.

/* ───────────────────────── Proyecto ───────────────────────── */

export const proyecto = {
  nombre: "VÉRTICE PREMIUM",
  ubicacion: "Puerto Madero · Dique 3",
  pisos: 42,
  subsuelos: 3,
  unidades: 126,
  cocheras: 140,
  terrenoM2: 2400,
  alturaM: 148,
  inicioObra: "2025-03",
  posesionEstimada: "2028-02",
  estructuraLegal: "Fideicomiso inmobiliario de administración, con precio cerrado en USD",
  estado: "Preventa abierta",
} as const;

/* ─────────────────────── Desarrolladora ─────────────────────── */

export const desarrolladora = {
  nombre: "Ondara Desarrollos",
  fundada: 2009,
  descripcion:
    "Desarrolladora porteña especializada en residencias de alta gama frente al agua. Más de 15 años construyendo en Puerto Madero, Núñez y Nordelta.",
  trayectoria: {
    proyectosEntregados: 14,
    m2Construidos: 210000,
    familias: 1850,
  },
  equipo: {
    arquitectura: "Estudio Varela Miró Arquitectos",
    construccion: "Basalto Constructora S.A.",
    paisajismo: "Taller Ceibo Paisaje",
    fiduciario: "Ribera Fiduciaria S.A.",
    comercializacion: "Ondara Ventas",
  },
} as const;

/* ───────────────────────── Contacto ───────────────────────── */

export const contacto = {
  direccion: {
    calle: "Juana Manso 1260",
    barrio: "Puerto Madero (Dique 3)",
    ciudad: "Ciudad Autónoma de Buenos Aires",
    cp: "C1107",
    linea: "Juana Manso 1260, Puerto Madero, CABA",
  },
  salaDeVentas: {
    direccion: "Juana Manso 1260 · Sala de ventas en obra",
    horario: [
      { dias: "Lunes a viernes", horas: "10 a 19 h" },
      { dias: "Sábados", horas: "11 a 17 h" },
    ],
    visitasAObra: "Último sábado de cada mes, con cita previa",
  },
  telefono: { display: "+54 11 5555-4242", href: "tel:+541155554242" },
  whatsapp: { display: "+54 9 11 5555-4242", href: "https://wa.me/5491155554242" },
  email: "ventas@verticepremium.com.ar",
  instagram: "@verticepremium.pm",
} as const;

/* ───────────────────────── Tipologías ───────────────────────── */

export type Ambiente = { nombre: string; medidas: string; m2: number };

export type Tipo = {
  id: string;
  tipologia: "2 ambientes" | "3 ambientes" | "Semipiso 4 ambientes" | "Penthouse";
  nombre: string;
  pisos: string;
  unidadesPorPiso: number;
  orientacion: string;
  m2Cubiertos: number;
  m2Semicubiertos: number; // balcón / terraza
  m2Totales: number;
  usdM2: number;
  precioDesde: number; // USD, piso más bajo de su rango
  ambientes: Ambiente[];
  destacados: string[];
};

export const tipos: Tipo[] = [
  {
    id: "2A",
    tipologia: "2 ambientes",
    nombre: "Tipo 2A · Dique",
    pisos: "2 a 14",
    unidadesPorPiso: 2,
    orientacion: "Oeste, al Dique 3",
    m2Cubiertos: 50,
    m2Semicubiertos: 8,
    m2Totales: 58,
    usdM2: 7400,
    precioDesde: 429200,
    ambientes: [
      { nombre: "Living-comedor", medidas: "5,60 × 4,10 m", m2: 23.0 },
      { nombre: "Cocina integrada", medidas: "2,40 × 2,60 m", m2: 6.2 },
      { nombre: "Dormitorio", medidas: "3,40 × 3,60 m", m2: 12.2 },
      { nombre: "Baño", medidas: "2,60 × 1,80 m", m2: 4.7 },
      { nombre: "Balcón corrido", medidas: "6,40 × 1,25 m", m2: 8.0 },
    ],
    destacados: ["Balcón corrido", "Cocina integrada con isla", "Placard de piso a techo"],
  },
  {
    id: "2B",
    tipologia: "2 ambientes",
    nombre: "Tipo 2B · Esquina",
    pisos: "2 a 14",
    unidadesPorPiso: 2,
    orientacion: "Noroeste, esquina",
    m2Cubiertos: 62,
    m2Semicubiertos: 10,
    m2Totales: 72,
    usdM2: 7800,
    precioDesde: 561600,
    ambientes: [
      { nombre: "Living-comedor", medidas: "6,20 × 4,30 m", m2: 26.7 },
      { nombre: "Cocina integrada", medidas: "2,60 × 2,80 m", m2: 7.3 },
      { nombre: "Dormitorio en suite", medidas: "3,60 × 4,00 m", m2: 14.4 },
      { nombre: "Vestidor", medidas: "1,60 × 2,00 m", m2: 3.2 },
      { nombre: "Baño en suite", medidas: "2,80 × 1,90 m", m2: 5.3 },
      { nombre: "Toilette", medidas: "1,20 × 1,60 m", m2: 1.9 },
      { nombre: "Balcón en L", medidas: "—", m2: 10.0 },
    ],
    destacados: ["Vista doble", "Suite con vestidor", "Toilette de recepción"],
  },
  {
    id: "3A",
    tipologia: "3 ambientes",
    nombre: "Tipo 3A · Río",
    pisos: "15 a 36",
    unidadesPorPiso: 2,
    orientacion: "Este y oeste, al dique y al río",
    m2Cubiertos: 82,
    m2Semicubiertos: 14,
    m2Totales: 96,
    usdM2: 8300,
    precioDesde: 796800,
    ambientes: [
      { nombre: "Living-comedor", medidas: "6,40 × 4,60 m", m2: 29.4 },
      { nombre: "Cocina", medidas: "3,00 × 3,20 m", m2: 9.6 },
      { nombre: "Dormitorio principal en suite", medidas: "3,60 × 4,20 m", m2: 15.1 },
      { nombre: "Baño en suite", medidas: "2,90 × 2,00 m", m2: 5.8 },
      { nombre: "Dormitorio 2", medidas: "3,20 × 3,40 m", m2: 10.9 },
      { nombre: "Baño", medidas: "2,60 × 1,80 m", m2: 4.7 },
      { nombre: "Lavadero", medidas: "1,60 × 1,80 m", m2: 2.9 },
      { nombre: "Balcón terraza", medidas: "7,00 × 2,00 m", m2: 14.0 },
    ],
    destacados: ["Balcón terraza con parrilla", "Dos baños completos", "Lavadero independiente"],
  },
  {
    id: "3B",
    tipologia: "3 ambientes",
    nombre: "Tipo 3B · Esquina",
    pisos: "15 a 36",
    unidadesPorPiso: 1,
    orientacion: "Norte, esquina",
    m2Cubiertos: 102,
    m2Semicubiertos: 16,
    m2Totales: 118,
    usdM2: 8800,
    precioDesde: 1038400,
    ambientes: [
      { nombre: "Living-comedor en esquina", medidas: "7,40 × 5,00 m", m2: 37.0 },
      { nombre: "Cocina con desayunador", medidas: "3,40 × 3,60 m", m2: 12.2 },
      { nombre: "Suite principal", medidas: "4,00 × 4,40 m", m2: 17.6 },
      { nombre: "Vestidor", medidas: "2,00 × 2,20 m", m2: 4.4 },
      { nombre: "Baño en suite", medidas: "3,00 × 2,20 m", m2: 6.6 },
      { nombre: "Dormitorio 2", medidas: "3,40 × 3,60 m", m2: 12.2 },
      { nombre: "Baño", medidas: "2,60 × 1,90 m", m2: 4.9 },
      { nombre: "Toilette", medidas: "1,30 × 1,60 m", m2: 2.1 },
      { nombre: "Lavadero", medidas: "1,80 × 2,00 m", m2: 3.6 },
      { nombre: "Balcón terraza en L", medidas: "—", m2: 16.0 },
    ],
    destacados: ["Vista al dique y al río", "Suite con vestidor", "Parrilla en balcón"],
  },
  {
    id: "4A",
    tipologia: "Semipiso 4 ambientes",
    nombre: "Semipiso 4A · Este",
    pisos: "37 a 39",
    unidadesPorPiso: 1,
    orientacion: "Este y norte, al río",
    m2Cubiertos: 138,
    m2Semicubiertos: 24,
    m2Totales: 162,
    usdM2: 9600,
    precioDesde: 1555200,
    ambientes: [
      { nombre: "Living-comedor en esquina", medidas: "9,20 × 5,40 m", m2: 49.7 },
      { nombre: "Cocina con desayunador", medidas: "4,20 × 3,80 m", m2: 16.0 },
      { nombre: "Suite principal", medidas: "4,40 × 4,60 m", m2: 20.2 },
      { nombre: "Vestidor", medidas: "2,40 × 2,20 m", m2: 5.3 },
      { nombre: "Baño en suite", medidas: "3,40 × 2,40 m", m2: 8.2 },
      { nombre: "Dormitorio 2", medidas: "3,60 × 3,60 m", m2: 13.0 },
      { nombre: "Dormitorio 3", medidas: "3,40 × 3,60 m", m2: 12.2 },
      { nombre: "Baño", medidas: "2,80 × 2,00 m", m2: 5.6 },
      { nombre: "Toilette", medidas: "1,40 × 1,80 m", m2: 2.5 },
      { nombre: "Lavadero y dependencia", medidas: "2,20 × 2,40 m", m2: 5.3 },
      { nombre: "Terraza", medidas: "—", m2: 24.0 },
    ],
    destacados: ["Palier privado", "Vista doble", "Dependencia de servicio"],
  },
  {
    id: "4B",
    tipologia: "Semipiso 4 ambientes",
    nombre: "Semipiso 4B · Oeste",
    pisos: "37 a 39",
    unidadesPorPiso: 1,
    orientacion: "Oeste y sur, al dique y la ciudad",
    m2Cubiertos: 160,
    m2Semicubiertos: 28,
    m2Totales: 188,
    usdM2: 9900,
    precioDesde: 1861200,
    ambientes: [
      { nombre: "Living-comedor en esquina", medidas: "10,40 × 5,60 m", m2: 58.2 },
      { nombre: "Cocina con isla y desayunador", medidas: "4,60 × 4,00 m", m2: 18.4 },
      { nombre: "Suite principal", medidas: "4,60 × 5,00 m", m2: 23.0 },
      { nombre: "Vestidor", medidas: "2,60 × 2,40 m", m2: 6.2 },
      { nombre: "Baño en suite con hidromasaje", medidas: "3,60 × 2,60 m", m2: 9.4 },
      { nombre: "Dormitorio 2 en suite", medidas: "3,80 × 3,60 m", m2: 13.7 },
      { nombre: "Dormitorio 3", medidas: "3,40 × 3,60 m", m2: 12.2 },
      { nombre: "Baño", medidas: "2,80 × 2,00 m", m2: 5.6 },
      { nombre: "Toilette", medidas: "1,40 × 1,80 m", m2: 2.5 },
      { nombre: "Lavadero y dependencia", medidas: "2,40 × 2,60 m", m2: 6.2 },
      { nombre: "Terraza con parrilla", medidas: "—", m2: 28.0 },
    ],
    destacados: ["Dos suites", "Atardecer sobre el dique", "Palier privado"],
  },
  {
    id: "PH",
    tipologia: "Penthouse",
    nombre: "Penthouse dúplex",
    pisos: "40 y 41",
    unidadesPorPiso: 1, // 2 unidades dúplex en total
    orientacion: "360°, río, dique y ciudad",
    m2Cubiertos: 230,
    m2Semicubiertos: 80,
    m2Totales: 310,
    usdM2: 12500,
    precioDesde: 3875000,
    ambientes: [
      { nombre: "Living de doble altura", medidas: "11,00 × 6,20 m · 5,60 m de alto", m2: 68.2 },
      { nombre: "Comedor", medidas: "5,00 × 4,20 m", m2: 21.0 },
      { nombre: "Cocina con isla", medidas: "5,20 × 4,00 m", m2: 20.8 },
      { nombre: "Suite principal con estar", medidas: "5,40 × 5,20 m", m2: 28.1 },
      { nombre: "Vestidor", medidas: "3,00 × 2,60 m", m2: 7.8 },
      { nombre: "Baño en suite con sauna", medidas: "4,00 × 3,00 m", m2: 12.0 },
      { nombre: "Suites 2 y 3", medidas: "4,00 × 3,80 m c/u", m2: 30.4 },
      { nombre: "Escritorio", medidas: "3,40 × 3,00 m", m2: 10.2 },
      { nombre: "Toilette", medidas: "1,60 × 1,80 m", m2: 2.9 },
      { nombre: "Lavadero y dependencia", medidas: "3,00 × 3,20 m", m2: 9.6 },
      { nombre: "Terraza con pileta privada", medidas: "Pileta 7,00 × 3,00 m", m2: 80.0 },
    ],
    destacados: ["Pileta privada", "Doble altura", "Ascensor privado", "2 cocheras + baulera incluidas"],
  },
];

/* ─────────────────────── Distribución por piso ─────────────────────── */

export const distribucion = [
  { pisos: "Subsuelos 1 a 3", uso: "140 cocheras, bauleras, sala de máquinas y carga para autos eléctricos" },
  { pisos: "Planta baja", uso: "Lobby triple altura, recepción y seguridad 24 h, sala de ventas" },
  { pisos: "1", uso: "Gym & wellness, spa, sauna, SUM y coworking" },
  { pisos: "2 a 14", uso: "2 ambientes · 4 unidades por piso (2A ×2, 2B ×2) · 52 unidades" },
  { pisos: "15 a 36", uso: "3 ambientes · 3 unidades por piso (3A ×2, 3B ×1) · 66 unidades" },
  { pisos: "37 a 39", uso: "Semipisos · 2 por piso (4A y 4B) · 6 unidades" },
  { pisos: "40 y 41", uso: "2 penthouses dúplex" },
  { pisos: "42", uso: "Pileta infinita, solárium y cubierta fotovoltaica de 320 kWp" },
  { pisos: "7, 14, 21, 28 y 35", uso: "Jardines en altura de doble altura" },
] as const; // 52 + 66 + 6 + 2 = 126 unidades

/* ───────────────────────── Precios ───────────────────────── */

export const precios = {
  moneda: "USD",
  vigencia: "Lista de preventa · diciembre 2026",
  ajustePorPiso: 0.008, // +0,8 % por cada piso sobre el más bajo de la tipología
  resumen: [
    { tipologia: "2 ambientes", m2: "58 – 72", desde: 429200, hasta: 620000 },
    { tipologia: "3 ambientes", m2: "96 – 118", desde: 796800, hasta: 1220000 },
    { tipologia: "Semipiso 4 ambientes", m2: "162 – 188", desde: 1555200, hasta: 1890000 },
    { tipologia: "Penthouse", m2: "310", desde: 3875000, hasta: 3906000 },
  ],
  complementos: [
    { item: "Cochera fija", precio: 65000 },
    { item: "Cochera doble", precio: 110000 },
    { item: "Baulera", precio: 14000 },
  ],
  expensasEstimadas: "USD 2,80 por m² al mes (referencia en dólares, se pagan en pesos)",
  disponibilidad: [
    { tipologia: "2 ambientes", disponibles: 31, total: 52 },
    { tipologia: "3 ambientes", disponibles: 41, total: 66 },
    { tipologia: "Semipiso 4 ambientes", disponibles: 4, total: 6 },
    { tipologia: "Penthouse", disponibles: 1, total: 2 },
  ],
} as const;

/** Precio de una unidad según tipo y piso. */
export function precioUnidad(tipoId: string, piso: number): number {
  const t = tipos.find((x) => x.id === tipoId);
  if (!t) throw new Error(`Tipo ${tipoId} inexistente`);
  const pisoBase = parseInt(t.pisos, 10);
  const pisosArriba = Math.max(0, piso - pisoBase);
  return Math.round((t.precioDesde * (1 + precios.ajustePorPiso * pisosArriba)) / 100) * 100;
}

/* ───────────────────────── Formas de pago ───────────────────────── */

export const formasDePago = {
  reserva: {
    monto: 10000,
    detalle: "Bloquea la unidad y el precio durante 10 días hábiles. Se descuenta del anticipo.",
  },
  planes: [
    {
      nombre: "Contado",
      esquema: "100 % a la firma del boleto",
      beneficio: "10 % de descuento sobre lista",
    },
    {
      nombre: "Plan 50/50",
      esquema: "50 % al boleto + 50 % en 24 cuotas mensuales fijas en USD",
      beneficio: "5 % de descuento sobre lista",
    },
    {
      nombre: "Plan Obra",
      esquema: "30 % al boleto + 40 % en 24 cuotas mensuales fijas en USD + 30 % a la posesión",
      beneficio: "Precio de lista, cuotas sin interés",
    },
    {
      nombre: "Plan Posesión",
      esquema: "30 % al boleto + 70 % a la posesión, con hasta el 60 % mediante crédito hipotecario",
      beneficio: "Crédito sujeto a aprobación bancaria",
    },
  ],
  medios: [
    "Transferencia en dólares a cuenta en Argentina",
    "Dólares billete en escribanía",
    "Pesos al tipo de cambio MEP del día de pago",
    "Permuta de inmuebles hasta el 30 % del valor (sujeta a tasación)",
  ],
  escrituracion: "Escritura y entrega de posesión estimadas para febrero 2028",
} as const;

/* ───────────────────────── Legales ───────────────────────── */

export const legales =
  "Proyecto ficticio con fines de portfolio. Imágenes, planos, precios y datos de contacto son ilustrativos y no constituyen una oferta. Medidas aproximadas, sujetas a ajustes de proyecto.";
