# Product review

Phase 9 fills in the review itself. Until then this file collects things
noticed during the build phases (plan §4 rule 8).

## Noticed during build

### Phase 0

- **Fixed: footer failed contrast.** The footer used `bg-black/40` over the bare
  white `<body>`, so it rendered as `#999` with grey/blue text on it (1.1–1.9:1).
  Now solid `#05080F`. Caught by the axe e2e test.
- **Fixed: dead certificate logo.** All five certificates hot-linked a Wikimedia
  thumbnail that now returns HTTP 400 (WebKit logged an error, Firefox blocked it).
  Every visitor already saw the letter fallback, so the `logoUrl` fields were removed.
- **Fixed (mostly): initial scroll-to-home landed off the launch pad on slow loads.**
  Web fonts swap in after the first anchor and move `#home`. App.js now re-anchors
  on `<main>` resizes until the visitor interacts (or 15 s), and `overflow-anchor: none`
  stops Chrome's scroll anchoring fighting the parallax transforms.
  **Still open:** under heavy parallel test load a ~20px drift reproduced about once
  per few hundred page loads and could not be caught with logging attached. The e2e
  helper tolerates 32px. Re-check after Phase 2/3 replace the parallax.
- **WebKit under full 3-browser load** occasionally stalls one worker (four
  consecutive 30 s timeouts in one run out of six). Not reproducible with WebKit alone.
- `package.json` / author email (`anmolk0992@gmail.com`) and the EmailJS `to_email`
  are hard-coded in `Contact.js`; consider reading them from `portfolioContent.json`.
- The `AltitudeGauge` rocket overlaps card content on mobile (covers the
  certificate "Active" badge at 390px). `MissionRail` replaces it in Phase 2.
- Local only: `~/Documents/Projects/node_modules` contains the `node` npm package
  (x64 v24). npm puts every ancestor `node_modules/.bin` on the script PATH, so
  `npm run <script>` in this repo runs on that Node and Vite fails to load its
  native binding. CI and Netlify are unaffected. Owner action: remove that folder
  (or run `npm uninstall node` there).

### Phase 1

- Gallery credits were taken from the official release pages (esawebb.org,
  science.nasa.gov). Where a release has several variants (e.g. Ring Nebula
  NIRCam `weic2320b` vs the NIRCam+MIRI pair `weic2320a`), the variant was
  inferred from the existing caption, not by matching pixels. Owner: confirm
  each `sourceUrl` points at the exact file in `public/assets/images/background/`.
- `navigation.sections` in `portfolioContent.json` was a second, unused copy
  of the section list; removed with its getter (one source of truth).
