# Anmol Khandekar — Portfolio

**Live: [anmolk.dev](https://anmolk.dev/)**

A one-page portfolio told as a rocket flight. The visitor lands on the launch pad at the bottom of the page and scrolls **up**. The rocket lifts off and flies past real images from the Webb, Hubble and Roman space telescopes (About, Experience, Projects, Live Apps). It is then pulled into a black hole rendered live (Certificates) and ends at the Singularity (Contact).

## What's in it

- **Bottom-up journey.** The DOM is in reverse narrative order (Contact at the top, Home at the bottom), and the page lands on the launch pad. A mission rail (`<nav aria-label="Journey">`) shows every stop and the current one.
- **One WebGL canvas behind the page** (three.js via React Three Fiber, lazy-loaded after the page has loaded):
  - starfield with parallax
  - space-telescope photo backdrops that cross-fade between stops
  - a procedural AK-01 rocket with the owner's photo in the porthole and a flame shader
  - the launch pad and lift-off (tower, service arm, smoke, telemetry HUD)
  - the black hole and Singularity shaders, with a white flash between them
- **A static journey that is always there.** Every stop has a DOM version (CSS scenes and an SVG rocket). It is what you see with reduced motion, without WebGL, after a lost WebGL context, and under the canvas on phones.
- **Live Apps** section for the owner's deployed side projects.
- **New space images**: a weekly GitHub workflow proposes the newest suitable ESA/Webb and ESA/Hubble Picture of the Month as a pull request, and one command adds any Webb, Hubble or Roman image by hand. See below.
- **Flight to infinity**, a small game behind the rocket. Click the rocket (or "Keep flying ▸" at the Singularity) and fly AK-01 for about three minutes, past real objects in order of distance from the Sun:
  - the inner Solar System;
  - the giant planets (Voyager 2's route);
  - the Kuiper belt, heliopause and Oort cloud;
  - out of the Milky Way to Andromeda (a detour);
  - then a straight course past the Coma Cluster to TON 618.

  The distance shown is exact at every object. It shows score, speed and the best score of every visitor, and has synthesised sound (on by default; the speaker button or M mutes it). It loads only when opened (about 22 KB gzip; three.js is shared with the journey), works with mouse, keys and touch, and is not offered without WebGL. If it fails to load or loses its GPU context, it shows a note and the site carries on.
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
| Space gallery: images, credits, telescopes, which image fills which stop | `src/data/spaceGallery.json` |
| Telescope names and light type shown on the cards | `src/journey/telescopes.js` |
| The journey: stop order, scenes, accents, rocket anchors | `src/journey/config.js` (`JOURNEY`) |
| Section order in the DOM | `src/hooks/useActiveSection.js` (`SECTION_ORDER`) |
| Sections and shared components | `src/sections/*`, `src/components/*` |
| 3D: canvas, scenes, rocket, shaders | `src/three/*` (pure maths in `src/three/lib/`) |
| Image robot and add-image command | `scripts/gallery/` and `.github/workflows/space-images.yml` |
| The game: copy, chapters, and every object with its real distance and fact (listed nearest first) | `src/data/flightGame.json` |
| The game: rules (pure, tested), scene, HUD | `src/game/lib/`, `src/game/scene/`, `src/game/GameView.jsx` |
| The game's world best score | `netlify/functions/highscore.mjs` (Netlify Blobs), logic in `src/game/lib/highscoreHandler.js` |

A data-integrity test (`src/data/data-integrity.test.js`) keeps these files consistent.

## Common edits

### The game's world best

On Netlify it just works: the function stores one record in a Netlify Blobs store (`flight-to-infinity`), with nothing to set up. `npm run dev` and `npm run preview` answer `/api/highscore` from memory instead (reset on restart). The server only accepts a run that the rules make possible (`validateRun` in `src/game/lib/score.js`). To reset the record, delete the `world-best` blob in the Netlify UI (Blobs).

To test a chapter in a dev build, open `/?chapter=3&god` (chapter 1–5, `god` = no damage).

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

### Pin a gallery image

`src/data/spaceGallery.json` has `slots` (which image fills each stop: `about`, `experience`, `projects`, `apps`), `pinned` and `images`. To keep an image in place:

1. Set the slot to its id, for example `"slots": { "about": "cosmic-cliffs", … }`.
2. Add the id to `"pinned"`.

The weekly robot never replaces or prunes a pinned image. The ‹ › arrows on each "Now passing" card still step through every image.

### New space images

Every image is shown as a full-screen backdrop cropped to the screen (`object-fit: cover`) around its focal point, so the robot checks quality for every layout before it accepts an image. Each image gets two files in `public/assets/images/gallery/`:

- `<id>.webp`: the whole image, fitted inside 2048×2048 (also the WebGL texture).
- `<id>-portrait.webp`: a 9:16 crop around the focal point, 1080 wide, served to portrait screens.

An image is rejected when:

- a layout would enlarge it too much: desktop 1920×1080 over 1.15×, ultrawide 2560×1080 over 1.35×, tablet and phone over 1.6×;
- it is an annotated, compass, scale-bar, comparison, artist's impression, infographic or similar variant;
- it is too bright for text (mean luminance over 0.35);
- more than 5% of its border is empty black (mosaic edges);
- the part behind the rocket on a desktop screen (the left 40%) is dull (colourfulness under 0.08).

**Weekly robot.** `.github/workflows/space-images.yml` ("Space images") runs every Monday and on demand from the Actions tab. `scripts/gallery/update-gallery.mjs`:

1. Reads the ESA/Webb and ESA/Hubble Picture of the Month feeds (ids `webb-…` and `hubble-…`).
2. Applies the checks above and picks the most colourful passing image of each feed, at most one per feed.
3. Writes the two files, puts each new image in the oldest unpinned slot and keeps at most 12 images.
4. Opens a pull request listing the credit line verbatim, the enlargement on each layout and the file sizes.

Nothing is merged automatically: look at the image, then merge (merging deploys). The ESA image servers are slow, so a run can take several minutes.

**Add an image by hand.** Roman (and any other Webb or Hubble image) has no feed, so add it from its page:

```bash
npm run gallery:add -- --url https://science.nasa.gov/asset/roman/<name>/ [--slot apps] [--pin] [--dry-run]
```

It accepts `esawebb.org/images/<id>/`, `esahubble.org/images/<id>/` and `science.nasa.gov/asset/{webb,hubble,roman}/<name>/` pages, runs the same checks and prints why an image fails. `--force` adds a failing image anyway (for example the Roman Galactic Center, which is a little soft on ultrawide screens).

- Preview the robot without writing anything: `npm run gallery:dry`. Apply locally: `npm run gallery:update`.
- One-time setup on GitHub: Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests".

### Change the social preview image

`public/og-image.jpg` is cut from the launch-pad screenshot baseline: `node scripts/make-og-image.mjs`.

## Tests

| Command | What it runs |
| --- | --- |
| `npm run lint` | ESLint (flat config) |
| `npm test` | Vitest: unit, component, 3D scene (React Three test renderer), data integrity, image robot (offline, against saved fixtures) |
| `npm run build` then `npm run test:size` | Bundle budgets: entry < +20 KB over the Phase 0 baseline; three.js chunk < 250 KB gzip and never in the entry |
| `npm run test:e2e` | Playwright in Chromium (WebGL via SwiftShader), Chromium without WebGL, WebKit and Firefox. Every test fails on any console error or warning. |
| `npm run test:e2e:gallery` | The e2e suite against a 12-image fixture gallery (`GALLERY_FILE` build switch) |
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

Space images: ESA/Webb, ESA/Hubble, NASA, CSA and STScI (Roman images: NASA). The credit line shown under each image is reproduced as published. Fonts: Inter, Instrument Serif and JetBrains Mono (Fontsource).
