# VÉRTICE PREMIUM · Landing cinematográfica de obra

[English](README.md) · **Español**

Landing de una torre residencial de 42 pisos sobre el Dique 3 de Puerto Madero (Buenos Aires). A medida que el visitante hace scroll, la torre se construye frente a sus ojos, desde el lote vacío hasta el edificio terminado de noche. La costanera, el cielo y el reflejo en el río no se mueven.

Preventa abierta. Diseño y desarrollo: **OnionDev**. Imágenes y video generados con IA.

## Lo más destacado
- **Timelapse de obra guiado por el scroll.** Un canvas fijo reproduce 361 cuadros atados al scroll (GSAP ScrollTrigger + Lenis). Son siete etapas de obra, cada una con su texto, su HUD de avance y su fecha.
- **Etapas alineadas al píxel.** Las siete fotos de etapa comparten la misma cámara y un entorno idéntico. Solo cambia la torre, siempre con el mismo centro y el mismo ancho. El timelapse se arma con esas fotos, así que cada cuadro tiene la misma nitidez que ellas.
- **Foto nítida en cada etapa.** Al llegar a cada etapa, la foto en alta resolución aparece con el scroll y se va cuando empieza la transición siguiente.
- **Tipologías con transición.** Son cuatro unidades: 2 ambientes, 3 ambientes, semipiso y penthouse. Cada una tiene su foto de interior, que entra con una cortina y un zoom leve. Las pestañas son accesibles (teclado y ARIA) y respetan la preferencia de reducir movimiento.
- **Todo lo que pregunta un comprador.** Ficha del proyecto, la torre piso por piso, superficies y ambientes de cada unidad, precios y disponibilidad de preventa, planes de pago, ubicación con mapa, desarrolladora y equipo, preguntas frecuentes y contacto directo (WhatsApp, teléfono, email). Todo sale de un único archivo de datos, `src/data/vertice.ts`.
- **Pensado para celular.**
  - Los cuadros, las fotos y el video del drone tienen recortes verticales 4:5.
  - En escritorio, los cuadros se sirven en AVIF, con WebP como respaldo.
  - Con ahorro de datos o 2G, el sitio usa un modo liviano que muestra solo las fotos de etapa.

## Cómo se arma el timelapse
1. **Fotos de etapa** (`assets-src/hero-video/assets/stages/`, 2400×1350): se generaron como ediciones de una única imagen maestra, así que la cámara y el entorno coinciden píxel por píxel.
2. **Timelapse** (`assets-src/hero-video/`): una composición de [HyperFrames](https://hyperframes.heygen.com) revela cada etapa sobre la anterior con una franja que nace en la costanera y se abre hacia arriba (el edificio) y hacia abajo (su reflejo). El último pasaje es un fundido a la noche. La altura de cada franja sale de medir qué filas cambian entre etapas.
3. **Cuadros**: la composición se renderiza como secuencia PNG y se convierte a `public/frames/f_0001.webp … f_0361.webp`.
   - Tamaño: 1600×900.
   - 60 cuadros por transición.
   - Etapas en los cuadros 1, 61, 121 … 361.
4. **Versiones optimizadas**: `npm run images` genera:
   - los cuadros AVIF para escritorio;
   - los recortes verticales para celular;
   - los anchos responsive de cada imagen;
   - el manifiesto de imágenes.

Para regenerar los cuadros, en `assets-src/hero-video/`:
```bash
npx hyperframes render --format png-sequence --fps 30 -o renders/frames
```
Después hay que pasar los PNG a `public/frames/f_NNNN.webp` en 1600×900 (WebP q88) y correr `npm run images`.

## Cómo empezar
```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # sitio estático en dist/
npm run preview    # sirve el build
```

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build estático en `dist/` |
| `npm run images` | Genera imágenes y video optimizados a partir de los originales de `public/` (el video requiere `ffmpeg`). Solo regenera lo que cambió; `-- --force` regenera todo |
| `npm test` | Tests (antes correr `npm run build`) |

## Estructura
```
src/
  pages/index.astro            Página: hero, drone, ficha, tecnología, amenities, torre, unidades, precios, ubicación, desarrolladora, preguntas, contacto
  pages/404.astro              Página de error
  pages/robots.txt.ts, sitemap.xml.ts  Se arman con `site` de astro.config.mjs
  components/BuildSequence.astro  Secuencia de obra con el scroll (canvas + fotos + HUD)
  components/Img.astro         <img> con srcset a partir del manifiesto
  components/Ficha|Torre|Precios|Ubicacion|Desarrolladora|Faq.astro  Secciones de la página
  data/sequence.json           Cuadros y etapas (cuadro y foto de cada una)
  data/content.js              Textos de etapas, tecnología y amenities; la foto de cada pestaña de unidades
  data/vertice.ts              Datos del proyecto: ficha, desarrolladora, contacto, tipologías, precios, formas de pago y legales
  data/images.json             Manifiesto de imágenes (generado)
  lib/                         Funciones compartidas por el navegador y el script de imágenes
scripts/optimize-images.mjs    Optimización de imágenes y video
public/                        Cuadros, fotos de etapa y media (originales + derivados)
assets-src/hero-video/         Proyecto de HyperFrames que arma el timelapse
tests/                         Tests con node:test, incluidos los adversariales
```

### Reglas de la secuencia
- `sequence.json → stages[i].frame` es el cuadro donde termina cada etapa.
- Una etapa del medio puede tener `"still": null`; en ese caso muestra el cuadro del video en lugar de una foto.
- La primera y la última etapa necesitan foto (precarga, `og:image` y poster del drone). Si falta, el build falla con un mensaje claro.
- En modo liviano, una etapa sin foto sigue mostrando la de la etapa anterior durante su pausa.

## Datos del proyecto
`src/data/vertice.ts` es la fuente de cifras, precios, contacto y aviso legal. Las pocas cifras escritas en los textos de las etapas (`content.js`) se comparan con ese archivo en los tests. Cada pestaña de unidades de `content.js` se une con sus tipos, su resumen de precios y su disponibilidad por el nombre (`2 ambientes`, `3 ambientes`, `Semipiso 4 ambientes`, `Penthouse`); si falta alguno, el build falla. Los datos son ficticios (proyecto de portfolio).

## SEO
- `site` en `astro.config.mjs` (`https://verticepremium.vercel.app`) define la URL canónica, las imágenes absolutas de Open Graph y Twitter, `robots.txt`, `sitemap.xml` y el JSON-LD (`ApartmentComplex`, sin precios).
- `public/og.jpg` (1200×630) es un recorte de la foto nocturna; `public/favicon.svg` y `apple-touch-icon.png` son los íconos.

## Imágenes optimizadas
Los originales de `public/` no se tocan. `npm run images` escribe:
- `public/frames-avif/`: cuadros de escritorio en AVIF, cerca de un 30 % más livianos que WebP. Si el navegador no soporta AVIF, usa `public/frames/`.
- `public/frames-mobile/`: recortes verticales 4:5, con un cuadro de cada dos más los cuadros de cada etapa.
- `public/stills/*-1280|1920|m.webp` y `public/media/*-640|1024|1440|m.*`: anchos responsive y recortes verticales.
- `src/data/images.json`: medidas y variantes para armar `srcset`.

`src/data/images-cache.json` guarda un hash de cada original y de los parámetros con que se generó, así que el script solo regenera lo que cambió. Los archivos generados se commitean, porque el deploy no corre el script.

## Tests
```bash
npm run build && npm test
```
Usan `node:test`, sin dependencias extra:
- Los del HTML leen `dist/`.
- Los del script trabajan sobre copias en la carpeta temporal del sistema.
- Los de transiciones manejan las líneas de tiempo reales de GSAP.
- Los de assets comprueban que el cuadro de cada etapa coincida con su foto.
- Los de SEO y datos comprueban URLs absolutas, JSON-LD, robots y sitemap, el aviso legal y que las cuentas de `vertice.ts` cierren.

## Ramas
- `develop`: trabajo del día a día; todos los cambios entran primero acá.
- `main`: producción; solo avanza desde `develop` cuando una versión está lista.

## Stack
[Astro](https://astro.build) · [GSAP](https://gsap.com) ScrollTrigger · [Lenis](https://lenis.darkroom.engineering) · [sharp](https://sharp.pixelplumbing.com) · [HyperFrames](https://hyperframes.heygen.com) · ffmpeg
