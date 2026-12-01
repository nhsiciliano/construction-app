# VÉRTICE PREMIUM · Cinematic construction landing

**English** · [Español](README.es.md)

A landing page for a 42-storey residential tower on Dique 3, Puerto Madero (Buenos Aires). As the visitor scrolls, the tower is built in front of them, from an empty lot to the finished building at night, with the waterfront, the sky and the river reflection staying perfectly still.

Presale open. Design and development: **OnionDev**. Images and video generated with AI.

## Highlights
- **Scroll-driven construction timelapse.** A sticky canvas plays 361 frames tied to the scroll (GSAP ScrollTrigger + Lenis). Seven construction stages, each with its own copy, progress HUD and date.
- **Pixel-aligned stages.** The seven stage photos share the same camera and an identical surrounding; only the tower changes, always with the same center and width. The timelapse is built from those photos, so every frame is as sharp as the stills.
- **Sharp photo at every stage.** At each stage mark the full-resolution photo fades in with the scroll and fades out as the next transition begins.
- **Unit typologies with transitions.** Four units (2 rooms, 3 rooms, half-floor and penthouse), each with its own interior photo that slides in with a curtain and a subtle zoom. Accessible tabs (keyboard, ARIA) and reduced-motion support.
- **Everything a buyer asks.** Project facts, floor-by-floor tower directory, per-unit areas and rooms, presale prices and availability, payment plans, location with map, developer and team, FAQ and direct contact (WhatsApp, phone, email). All of it renders from a single data file, `src/data/vertice.ts`.
- **Built for phones.** Portrait 4:5 crops of the frames, stills and drone video; AVIF frames on desktop with WebP fallback; a stills-only lite mode for data saver and 2G connections.

## How the timelapse is made
1. **Stage photos** (`assets-src/hero-video/assets/stages/`, 2400×1350): generated as edits of a single master image, so camera and surroundings match pixel for pixel.
2. **Timelapse** (`assets-src/hero-video/`): a [HyperFrames](https://hyperframes.heygen.com) composition reveals each stage over the previous one with a band that starts at the waterfront and opens upward (the building) and downward (its reflection). The last transition fades to night. Each band's height comes from measuring which rows change between stages.
3. **Frames**: rendered as a PNG sequence, converted to `public/frames/f_0001.webp … f_0361.webp` (1600×900, 60 frames per transition, stages at frames 1, 61, 121 … 361).
4. **Optimized derivatives**: `npm run images` builds AVIF frames for desktop, portrait crops for phones, responsive widths for every image and the image manifest.

To regenerate the frames, run in `assets-src/hero-video/`:
```bash
npx hyperframes render --format png-sequence --fps 30 -o renders/frames
```
Then convert the PNGs to `public/frames/f_NNNN.webp` at 1600×900 (WebP q88) and run `npm run images`.

## Getting started
```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # static site in dist/
npm run preview    # serve the build
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Static build in `dist/` |
| `npm run images` | Generates optimized images and video from the originals in `public/` (needs `ffmpeg` for video). Only rebuilds what changed; `-- --force` rebuilds everything |
| `npm test` | Test suite (run `npm run build` first) |

## Project structure
```
src/
  pages/index.astro            Page: hero, drone, facts, technology, amenities, tower, units, prices, location, developer, FAQ, contact
  pages/404.astro              Not-found page
  pages/robots.txt.ts, sitemap.xml.ts  Built from `site` in astro.config.mjs
  components/BuildSequence.astro  Scroll-driven construction sequence (canvas + stills + HUD)
  components/Img.astro         <img> with srcset from the image manifest
  components/Ficha|Torre|Precios|Ubicacion|Desarrolladora|Faq.astro  Page sections
  data/sequence.json           Frames and stages (frame mark and photo for each)
  data/content.js              Copy for stages, technology and amenities; one photo per unit tab
  data/vertice.ts              Project data: facts, developer, contact, unit types, prices, payment plans, legal notice
  data/images.json             Image manifest (generated)
  lib/                         Helpers shared by the browser and the image script
scripts/optimize-images.mjs    Image and video optimization pipeline
public/                        Frames, stage photos and media (originals + derivatives)
assets-src/hero-video/         HyperFrames project that builds the timelapse
tests/                         node:test suites, including adversarial tests
```

### Sequence rules
- `sequence.json → stages[i].frame` is the frame where each stage ends.
- A stage in the middle may use `"still": null` and will show the video frame instead of a photo.
- The first and last stages require a photo (preload, `og:image` and drone poster); the build fails with a clear message otherwise.
- In lite mode, a stage without a photo keeps showing the previous stage's photo during its pause.

## Project data
`src/data/vertice.ts` is the source for numbers, prices, contact details and the legal notice. The few figures written into the stage copy in `content.js` are checked against it by the tests. Each unit tab in `content.js` is joined to its types, price summary and availability by name (`2 ambientes`, `3 ambientes`, `Semipiso 4 ambientes`, `Penthouse`); the build fails if one is missing. The data is fictional (portfolio project).

## SEO
- `site` in `astro.config.mjs` (`https://verticepremium.vercel.app`) drives the canonical URL, absolute Open Graph and Twitter images, `robots.txt`, `sitemap.xml` and the JSON-LD (`ApartmentComplex`, no prices).
- `public/og.jpg` (1200×630) is cropped from the night stage photo; `public/favicon.svg` and `apple-touch-icon.png` are the icons.

## Image pipeline
The originals in `public/` are never modified. `npm run images` writes:
- `public/frames-avif/`: desktop frames in AVIF, about 30% smaller than WebP, with `public/frames/` as fallback.
- `public/frames-mobile/`: 4:5 portrait crops, every other frame plus each stage frame.
- `public/stills/*-1280|1920|m.webp` and `public/media/*-640|1024|1440|m.*`: responsive widths and portrait crops.
- `src/data/images.json`: sizes and variants used to build `srcset`.

`src/data/images-cache.json` stores a hash of each original and of the parameters used, so the script only rebuilds what changed. Generated files are committed: the deploy doesn't run the script.

## Tests
```bash
npm run build && npm test
```
They use `node:test` with no extra dependencies:
- HTML checks read `dist/`.
- Script tests run on copies in the system temp folder.
- Transition tests drive the real GSAP timelines.
- Asset tests check that every stage frame matches its photo.
- SEO and data tests check absolute URLs, JSON-LD, robots/sitemap, the legal notice and that `vertice.ts` adds up.

## Branches
- `develop`: day-to-day work. All changes land here first.
- `main`: production. It only moves forward from `develop` once a version is ready.

## Stack
[Astro](https://astro.build) · [GSAP](https://gsap.com) ScrollTrigger · [Lenis](https://lenis.darkroom.engineering) · [sharp](https://sharp.pixelplumbing.com) · [HyperFrames](https://hyperframes.heygen.com) · ffmpeg
