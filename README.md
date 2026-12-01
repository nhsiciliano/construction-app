# VÉRTICE PREMIUM · Landing cinematográfica

Landing de una torre residencial ficticia en Puerto Madero que se construye a medida que el usuario hace scroll.
Proyecto de portfolio de Nicolás Siciliano. Imágenes y video generados con IA (GPT Image 2.6 + Seedance 2.5 vía Higgsfield).

## Correr
```bash
npm install
npm run dev
```

## Cómo funciona la secuencia de obra
- `src/data/sequence.json` define las 7 etapas y sus imágenes nítidas (`public/stills`).
- **Modo fundidos** (`frameCount: 0`): pasa de una etapa a otra con fundido cruzado y leve zoom.
- **Modo timelapse** (`frameCount: N`): dibuja en canvas los cuadros `public/frames/f_0001.webp…` y en el último tramo de cada transición funde, siguiendo el scroll, la imagen nítida de la etapa. Cada `stages[i].frame` es el número de cuadro donde termina esa etapa (1, 61, 121… 361: 60 cuadros por transición). Con `"still": null` una etapa del medio no muestra imagen nítida y queda el cuadro del video. La primera y la última etapa sí necesitan foto (precarga, `og:image` y poster del drone): si falta, el build falla con un mensaje claro. En modo liviano (ahorro de datos o 2G, sin cuadros) una etapa sin foto sigue mostrando la de la etapa anterior durante su pausa.

### De dónde salen los cuadros
- `assets-src/hero-video/assets/stages/*.png`: las 7 fotos de etapa (2400×1350), alineadas al píxel: misma cámara y entorno idéntico, solo cambia la torre (mismo centro y ancho en todas). Las mismas fotos, en WebP, son `public/stills/`.
- `assets-src/hero-video/`: proyecto de [HyperFrames](https://hyperframes.heygen.com) que arma el timelapse con esas fotos. Cada etapa se revela sobre la anterior con una franja que nace en la costanera y se abre hacia arriba (la obra) y hacia abajo (el reflejo); el último pasaje es un fundido a la noche. Las alturas de cada franja salen de medir qué filas cambian entre etapas (ver `index.html`).
- Para regenerar: en `assets-src/hero-video/`, `npx hyperframes render --format png-sequence --fps 30 -o renders/frames` (361 PNG a 1920×1080, ignorados por git); después pasarlos a `public/frames/f_NNNN.webp` en 1600×900 (WebP q88) y correr `npm run images`.
- La secuencia anterior (clips de video a 1280×720 con la torre retocada) está en el historial de git, antes de este cambio.
- Textos de cada etapa, tecnología, amenities y unidades: `src/data/content.js`.

## Imágenes optimizadas
Los originales de `public/` no se tocan. `npm run images` genera las versiones livianas (requiere `ffmpeg` para el video) y el manifiesto `src/data/images.json`:
- `public/frames-avif/`: cuadros en AVIF para escritorio (~30% menos que WebP). Si el navegador no soporta AVIF, se usan los WebP de `public/frames/`.
- `public/frames-mobile/`: recorte vertical (proporción 4:5) con 1 de cada 2 cuadros más los cuadros donde termina cada etapa, para pantallas verticales (`sequence.json → mobile`).
- `public/stills/*-1280|1920|m.webp` y `public/media/*-640|1024|1440.webp`: anchos para `srcset` y recorte vertical para celular.
- `public/media/drone-m.mp4`: video recortado para celular.
- Con ahorro de datos activado o conexión 2G, la secuencia usa solo las imágenes de cada etapa.

Después de cambiar o agregar un original, volver a correr `npm run images`. Solo regenera lo que cambió: `src/data/images-cache.json` guarda, por cada salida, un hash del original y de los parámetros (proporción, calidad, anchos), así que también detecta cambios en `sequence.json`. `-- --force` regenera todo. Los archivos generados y la caché se commitean: el deploy no corre este script.

## Tests
```bash
npm run build && npm test
```
Usan `node:test` (sin dependencias extra). Los del HTML leen `dist/`, por eso el build va primero. Los del script trabajan sobre copias en el directorio temporal del sistema (`TMPDIR`).

## Stack
Astro · GSAP ScrollTrigger · Lenis
