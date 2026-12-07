# Anmol Khandekar — Portfolio

**Live: [anmolk.dev](https://anmolk.dev/)**

A one-page portfolio told as a rocket flight. The visitor lands on the launch pad at the bottom of the page and scrolls **up**. The rocket lifts off and flies past real James Webb Space Telescope images (About, Experience, Projects, Live Apps). It is then pulled into a black hole rendered live (Certificates) and ends at the Singularity (Contact).

## What's in it

- **Bottom-up journey.** The DOM is in reverse narrative order (Contact at the top, Home at the bottom), and the page lands on the launch pad. A mission rail (`<nav aria-label="Journey">`) shows every stop and the current one.
- **One WebGL canvas behind the page** (three.js via React Three Fiber, lazy-loaded after the page has loaded):
  - starfield with parallax
  - JWST photo backdrops that cross-fade between stops
  - a procedural AK-01 rocket with the owner's photo in the porthole and a flame shader
  - the launch pad and lift-off (tower, service arm, smoke, telemetry HUD)
  - the black hole and Singularity shaders, with a white flash between them
- **A static journey that is always there.** Every stop has a DOM version (CSS scenes and an SVG rocket). It is what you see with reduced motion, without WebGL, after a lost WebGL context, and under the canvas on phones.
- **Live Apps** section for the owner's deployed side projects.
- **Monthly JWST images**: a GitHub workflow proposes the newest suitable ESA/Webb Picture of the Month as a pull request. See below.
- **Contact form** via EmailJS, with a `mailto:` fallback when EmailJS is not configured or fails.

## Getting started

Requires Node 22 (`.nvmrc`).

```bash
npm install
cp .env.example .env   # optional: EmailJS keys for the contact form
npm run dev            # http://localhost:3000
```

## Where things live

| What | Where |
| --- | --- |
| All copy (sections, apps, certificates, contact) | `src/data/portfolioContent.json` |
| JWST gallery: images, credits, which image fills which stop | `src/data/jwstGallery.json` |
| The journey: stop order, scenes, accents, rocket anchors | `src/journey/config.js` (`JOURNEY`) |
| Section order in the DOM | `src/hooks/useActiveSection.js` (`SECTION_ORDER`) |
| Sections and shared components | `src/sections/*`, `src/components/*` |
| 3D: canvas, scenes, rocket, shaders | `src/three/*` (pure maths in `src/three/lib/`) |
| Monthly image robot | `scripts/jwst/` and `.github/workflows/jwst-monthly.yml` |

A data-integrity test (`src/data/data-integrity.test.js`) keeps these files consistent.

## Common edits

### Add a live app

1. Add an entry to `apps.items` in `src/data/portfolioContent.json`:
   ```json
   {
     "id": "myapp",
     "name": "My App",
     "tagline": "One line about it.",
     "description": "Shown only when there are no highlights.",
     "url": "https://myapp.anmolk.dev",
     "screenshot": "/assets/images/apps/myapp.webp",
     "status": "Live",
     "techStack": ["React", "Vite"],
     "highlights": ["Up to three short points"]
   }
   ```
   The URL must be `https://<name>.anmolk.dev`; the integrity test enforces this.
2. Capture its screenshot from the live site: `node scripts/capture-app-screenshots.mjs myapp`.
3. Run `npm test` and `npm run test:e2e`.

### Pin a JWST image

`src/data/jwstGallery.json` has `slots` (which image fills each stop: `about`, `experience`, `projects`, `apps`), `pinned` and `images`. To keep an image in place:

1. Set the slot to its id, for example `"slots": { "about": "cosmic-cliffs", … }`.
2. Add the id to `"pinned"`.

The monthly robot never replaces or prunes a pinned image. The ‹ › arrows on each "Now passing" card still step through every image.

### The monthly JWST image

`.github/workflows/jwst-monthly.yml` runs every Monday (and on demand from the Actions tab). The robot (`scripts/jwst/update-gallery.mjs`):

1. Reads the ESA/Webb Picture of the Month feed.
2. Rejects unsuitable images: narrower than 1920px, aspect outside 1.2–2.4, annotated, compass, scale-bar or comparison variants, or too bright for text (mean luminance > 0.35).
3. Picks the most colourful of the rest.
4. Writes `public/assets/images/jwst/<id>-1920.webp` and `-960.webp`.
5. Puts the image in the oldest unpinned slot and keeps at most 12 images.
6. Opens a pull request with the credit line verbatim.

Nothing is merged automatically: look at the image, then merge (merging deploys).

- Preview locally without writing anything: `npm run jwst:dry`. Apply locally: `npm run jwst:update`.
- One-time setup on GitHub: Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests".

### Change the social preview image

`public/og-image.jpg` is cut from the launch-pad screenshot baseline: `node scripts/make-og-image.mjs`.

## Tests

| Command | What it runs |
| --- | --- |
| `npm run lint` | ESLint (flat config) |
| `npm test` | Vitest: unit, component, 3D scene (React Three test renderer), data integrity, JWST robot (offline, against saved fixtures) |
| `npm run build` then `npm run test:size` | Bundle budgets: entry < +20 KB over the Phase 0 baseline; three.js chunk < 250 KB gzip and never in the entry |
| `npm run test:e2e` | Playwright in Chromium (WebGL via SwiftShader), Chromium without WebGL, WebKit and Firefox. Every test fails on any console error or warning. |
| `npm run test:e2e:gallery` | The e2e suite against a 12-image fixture gallery (`JWST_GALLERY` build switch) |
| `npm run test:visual` | Screenshot tests only |
| `npm run test:lighthouse` | Lighthouse CI on a mobile profile: Performance ≥ 85, Accessibility ≥ 95, SEO 100, LCP < 2.5 s. Local only; too noisy for CI. |
| `npm run verify` | The regression gate: lint, unit, build, size, e2e |

**Updating screenshot baselines.** Baselines are rendered on macOS, so CI skips `@visual` tests. After an intended visual change:

```bash
npx playwright test --grep @visual --project=chromium --project=chromium-no-webgl --update-snapshots=all
```

Then review every changed image in `tests/e2e/__screenshots__/` before committing. The plain `--update-snapshots` flag skips images whose diff is under the tolerance.

**Test-only URL hooks** (dev and e2e builds, never production):

- `?p=0..1` pins journey progress.
- `?freeze` stops every clock.
- `?debug` outlines the rocket's box and the text boxes it must avoid.
- `?tier=low|medium|high` pins the render quality.

## Deployment

Netlify builds `main` with Node 22 (`netlify.toml`). See [DEPLOYMENT.md](DEPLOYMENT.md) for environment variables and checks.

## Credits

JWST images: ESA/Webb, NASA, CSA and STScI. The credit line shown under each image is reproduced as published. Fonts: Inter, Instrument Serif and JetBrains Mono (Fontsource).
