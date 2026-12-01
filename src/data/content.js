// Textos de cada etapa del recorrido de construcción.
export const stages = [
  {
    id: 'terreno',
    kicker: 'Etapa 0 · Terreno',
    title: 'Todo empieza\nen el agua.',
    body: 'Un lote frente al Dique 3 de Puerto Madero. 2.400 m² de suelo ganado al río, listos para sostener lo que viene.',
    floors: 0, progress: 0, date: 'Mar 2025',
  },
  {
    id: 'cimientos',
    kicker: 'Etapa 1 · Cimientos',
    title: '28 metros\nhacia abajo.',
    body: 'Pilotes de hormigón armado hasta el estrato firme y cuatro subsuelos impermeabilizados por debajo de la napa.',
    floors: 0, progress: 12, date: 'Ago 2025',
  },
  {
    id: 'estructura',
    kicker: 'Etapa 2 · Estructura',
    title: 'Un piso\ncada seis días.',
    body: 'Encofrado trepante y hormigón de alta resistencia. El núcleo sube primero; las losas lo siguen, nivel por nivel.',
    floors: 21, progress: 38, date: 'Mar 2026',
  },
  {
    id: 'envolvente',
    kicker: 'Etapa 3 · Envolvente',
    title: 'Vidrio que\npiensa la luz.',
    body: 'Muro cortina de DVH con control solar y aletas verticales de aluminio que filtran el sol de la tarde sin cerrar la vista.',
    floors: 42, progress: 64, date: 'Oct 2026',
  },
  {
    id: 'coronamiento',
    kicker: 'Etapa 4 · Coronamiento',
    title: 'Jardines\nen altura.',
    body: 'Terrazas verdes cada siete pisos y una cubierta de paneles solares que abastece las áreas comunes.',
    floors: 42, progress: 86, date: 'May 2027',
  },
  {
    id: 'terminada',
    kicker: 'Etapa 5 · Terminada',
    title: 'VÉRTICE\nPREMIUM.',
    body: '42 pisos. 126 residencias. Una nueva forma de habitar el río.',
    floors: 42, progress: 100, date: 'Dic 2027',
  },
  {
    id: 'noche',
    kicker: 'Entrega · Diciembre 2027',
    title: 'Y la ciudad\nse enciende.',
    body: 'Seguí bajando para conocer la torre por dentro.',
    floors: 42, progress: 100, date: 'Dic 2027',
  },
];

export const tech = [
  { n: '01', title: 'Fachada inteligente', body: 'DVH de baja emisividad y aletas verticales calculadas para cada orientación. Hasta 40% menos carga térmica.' },
  { n: '02', title: 'Energía solar', body: 'Cubierta fotovoltaica de 320 kWp que abastece iluminación, bombas y amenities.' },
  { n: '03', title: 'VÉRTICE HOME', body: 'Domótica en cada unidad: clima, luces, accesos y consumo en tiempo real desde el panel o el teléfono.' },
  { n: '04', title: 'Agua de lluvia', body: 'Captación y reutilización para riego de los jardines en altura y limpieza de fachada.' },
];

export const amenities = [
  { img: '/media/lobby.webp', title: 'Lobby triple altura', body: 'Hormigón visto, roble y travertino. Recepción y seguridad 24 h.' },
  { img: '/media/pileta.webp', title: 'Pileta infinita · Piso 42', body: 'Bajo la cubierta solar, con el río como horizonte.' },
  { img: '/media/terraza.webp', title: 'Jardines en altura', body: 'Terrazas verdes de doble altura cada siete niveles.' },
  { img: '/media/gym.webp', title: 'Gym & wellness', body: 'Equipamiento de última generación frente al dique.' },
];

export const units = [
  { id: 'a', img: '/media/u-2amb.webp', alt: 'Living comedor de 2 ambientes con cocina integrada y balcón al dique', name: '2 ambientes', floors: 'Pisos 2 a 14', area: '58 – 72 m²', note: 'Balcón corrido y cocina integrada.' },
  { id: 'b', img: '/media/living.webp', alt: 'Living de 3 ambientes con vista al dique y al río', name: '3 ambientes', floors: 'Pisos 15 a 28', area: '96 – 118 m²', note: 'Dos frentes y suite principal con vestidor.' },
  { id: 'c', img: '/media/u-semipiso.webp', alt: 'Living en esquina de un semipiso con vista doble al río y al dique', name: 'Semipiso 4 ambientes', floors: 'Pisos 29 a 39', area: '162 – 188 m²', note: 'Vista doble al río y al dique.' },
  { id: 'd', img: '/media/u-penthouse.webp', alt: 'Living de doble altura del penthouse con terraza y pileta privada', name: 'Penthouse', floors: 'Pisos 40 y 41', area: '310 m²', note: 'Doble altura, terraza propia y pileta privada.' },
];
