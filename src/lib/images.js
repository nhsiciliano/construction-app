// Ayudas para usar src/data/images.json (lo genera scripts/optimize-images.mjs).

/** Arma el atributo srcset a partir de las variantes de una entrada del manifiesto. */
export const srcset = (entry) => entry.variants.map((v) => `${v.src} ${v.width}w`).join(', ');

/**
 * `sizes` para una imagen a pantalla completa con object-fit: cover: en ventanas más altas que la imagen,
 * se dibuja más ancha que el viewport (alto × proporción). Usar el mismo valor en `imagesizes` del preload.
 */
export const coverSizes = (entry) => `max(100vw, ${Math.ceil((entry.width / entry.height) * 100)}vh)`;

/** Variante más chica de una entrada (útil para posters u og:image livianos). */
export const smallest = (entry) => entry.variants[0].src;
