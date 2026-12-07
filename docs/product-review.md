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

### Phase 2

- The Phase 0 email note is resolved: the form's address comes from
  `personal.email` in `portfolioContent.json` (`buildMailto` / EmailJS `to_email`).
- The `AltitudeGauge` overlap is resolved: the rail sits in its own band
  (bottom on desktop, top bar on phones), with a fade so long sections never
  run text under the stop labels.
- The certificates rocket anchor was moved left (`x 0.5 → 0.3`) after the
  first desktop baseline showed it crossing the featured card's header.
- `index.html` preloaded the old Pillars hero image, which the new launch pad
  doesn't show. WebKit warned about it; removed.
- **Visual threshold is loose:** `maxDiffPixelRatio: 0.01` means changes to
  under ~10k pixels (e.g. the rail fade) pass without updating baselines.
  `--update-snapshots` also skips them; use `--update-snapshots=all` when
  regenerating. Consider tightening to `0.002` once the 3D layer is stable.
- **Lighthouse (local, preview build):** accessibility 100 / best practices
  100 / SEO 100 on mobile and desktop; performance 99 desktop, **85 mobile**.
  Revisit in Phase 8 (likely the Instrument Serif and JetBrains Mono font files
  and the first JWST image).
- On phones the launch pad's buttons used to fall below the first screen.
  Resolved (owner asked me to decide): the highlights stay three-across as a
  compact row on phones, and an e2e test keeps the name, highlights and both
  buttons fully on screen at 390×844.
- App screenshots were captured from the live sites with
  `scripts/capture-app-screenshots.mjs` (owner approved). App details were
  filled only from each site's public page; the stack chips are limited to
  what the live bundles and headers show (Steadfast: React, Vite, Supabase,
  PWA, Netlify; Hirevo: Next.js, Railway). Status: Steadfast "Live" (no beta
  wording on the site), Hirevo "Beta" ("Free while in beta"). Owner: add any
  stack details that aren't visible from outside (e.g. Hirevo's backend).
- Steadfast's bundle includes an optional bring-your-own-key AI feature
  (Claude / OpenRouter) that its public page doesn't mention, so the card
  leaves it out. Owner: add it as a highlight if you want it shown.
- The app card shows the long description only when an app has no
  highlights; with both, the card repeated itself and ran under the rail.

### Phase 3

- **three.js pinned to 0.182.** `@react-three/fiber` 9.8.2 (the latest
  stable) still creates a `THREE.Clock`, which three r183+ deprecates with a
  console warning on every page load. Unpin once R3F switches to `Timer`
  (R3F 10 is in beta).
- **The three.js chunk is already 232 KB gzip of its 250 KB budget**, with
  only stars and image planes. R3F's catalogue imports all of three.js, so
  tree-shaking barely helps. Phases 4–6 add the rocket, postprocessing and a
  shader; Phase 8 may need to drop `@react-three/postprocessing` for a
  hand-written pass, or raise the budget with the owner's agreement.
- Quality tier: drei's `PerformanceMonitor` would misread the on-demand
  frame loop (idle gaps look like a slow device), so frame times come from a
  small sampler that counts only consecutive active frames.
- `?p=` lands through the App's own launch-pad anchoring, so it also works
  in the static fallback (useful for Phase 9 screenshots).
- The Now passing ‹ › arrows now change the 3D photo too: the canvas reads
  each stop's current photo from the DOM (`data-src`).
- The first full run hung WebKit workers for 15 minutes. The cause was in
  this phase's code: the WebGL probe released its test context, Firefox
  logged "WebGL context was lost" on every load, and its failing pages
  competed with WebKit for the GPU. Fixed (with a unit test that fails on the
  old probe). Two full runs since: 111 passed in ~53 s. Playwright now has a
  10-minute `globalTimeout` so a hang fails fast.
- CI also runs the `chromium-no-webgl` project, so the static fallback is
  checked on every PR.

### Phase 4

- **The 3D rocket is desktop-only (≥ 1024px).** Below that the layout
  stacks, and a rocket fixed to the screen would sit behind scrolling text.
  Phones and tablets keep the static SVG rocket, which scrolls with each
  section (the plan's "heavy effects off" on mobile).
- **No postprocessing Bloom.** An additive glow sprite at the nozzle gives
  the glow; the bloom pass would push the 3D chunk over its 250 KB budget
  (now 236.6 KB). `@react-three/postprocessing` and `postprocessing` are
  unused; removed in Phase 8's dependency clean-up.
- **"Never covers text", made precise.** The canvas sits behind the DOM, so
  the rocket can never draw over text; the real risk is text on the bare
  scrim sitting over a bright hull. The unit test checks every keyframe at
  four desktop sizes, and every point between keyframes against the text
  actually on screen (both sections, slid by the scroll). Glass caption
  cards may slide over the rocket while scrolling (their backgrounds keep
  text readable). The test caught three real overlaps, all fixed: lift-off
  anchor x 0.36 → 0.34, experience and apps y → 0.42 (they grazed the
  caption at 1024×768), and the launch-pad panel now caps at 62vw on desktop
  (at 1024px it reached under the rocket).
- Until Phases 5–6, Home, Certificates and Contact still use their opaque
  CSS scenes, which hide the 3D rocket; the static rocket shows there.
- Panel seams are thin rings rather than a generated roughness texture:
  same look in the SVG, no texture memory.
- fps (soft): 42.5 fps at About in headless Chromium under parallel e2e load.

### Phase 5

- **The take-off is spread across Home's scroll.** Ignition runs at 5% of
  Home's progress and the rocket clears the pad at about two-thirds, where
  the flight plan is centred. The first design squeezed the whole climb
  into the last few percent, so the rocket jumped. It also left the
  launch-pad panel overlapping the rocket while it held on the pad, which
  the overlay test caught.
- **The rocket passes behind the flight-plan text mid-take-off.** That
  window is excluded from the never-covers-text check. The canvas is behind
  the DOM, and the new lift-off scrim keeps the text readable as the rocket
  passes.
- **Lift-off scrim.** With WebGL on and the CSS earth scene hidden, the
  flight plan sat directly on the next stop's photo during the climb.
  `.home__scrim` darkens it on desktop only. The speed streaks now fade out
  before the photo appears (they lingered over it).
- **Earth 3D is desktop-only**, like the rocket: tower, service arm, smoke,
  searchlights and sky. Phones keep the CSS launch pad.
- The telemetry readout (`T+`, altitude, velocity) is computed from scroll
  progress and is illustrative, not real flight data. It uses fixed-width
  values, so the HUD doesn't jitter.
- Bundle: the three.js chunk is now 238.7 KB of its 250 KB budget, with
  Phase 6's shader still to come.

### Phase 6

- **Frame rate.** On the real GPU (headed Chromium on this Mac, one
  worker) the black hole holds 60 fps on both the high and low tiers (the
  vsync cap). In the headless e2e run, Chromium renders with SwiftShader
  (software) beside three other workers, so the logged 12–30 fps measures
  the test machine, not the site. A `?tier=low|medium|high` test hook pins
  the tier for these samples (inert in production).
- **The black hole and Singularity also run on phones**, centred at the top
  of the screen, like the JWST photos. The rocket stays the static SVG
  there (Phase 4).
- **The flash is a DOM layer**, not part of the shader. It plays only when
  the visitor scrolls in from the black hole's second half. A jump
  (instant rail click, deep link, `?p=`) skips it, and it doesn't play
  without WebGL. "The contact form fades in after the flash" is the white
  layer fading off the form. The form itself is never hidden or disabled,
  so it works whether or not the flash has played (e2e checks it just past
  the boundary).
- **Lighter scrim for the ending on desktop**, as for the JWST stops: the
  original left-side scrim greyed the gold disk and the Singularity's core.
  The text side keeps its dark scrim.
- The rocket dims by lowering its lights; the porthole photo is unlit, so
  it stays bright as the rocket falls in. That reads well, so it is kept.
- The Phase 4 note that Certificates and Contact still use their opaque CSS
  scenes is resolved: with WebGL on, both CSS scenes and the static rocket
  step aside.
- Bundle: the three.js chunk is now 242 of 250 KB. The flash logic lives in
  `journey/flash.js`, so the main bundle doesn't pull in 3D code (entry
  73.97 KB).

### Phase 7

- **Live dry run (2026-12-07): nothing suitable this month.** Each rejection
  is correct:
  - `potm2611a` is too wide (aspect 3.05).
  - `potm2610a` is slightly too bright (mean luminance 0.36, limit 0.35).
  - `potm2609a` is nearly square (1.03).

  The current backdrops measure 0.19–0.27, so the plan's 0.35 stays; to
  accept brighter images, change `RULES.maxLuminance` in
  `scripts/jwst/lib/filter.mjs`.
- **Aspect is strict 1.2–2.4.** The plan's "unless the focal crop still
  fits" exception isn't implemented: a 3:1 panorama loses too much on a
  16:10 screen, and on a phone it would be a sliver.
- **Download = "Publication JPEG"** (a few MB), not the largest file: the
  page's "Large JPEG" is the full-resolution original (93 MB for
  potm2611a). We only need 1920px.
- **Captions come from the detail page.** The feed's description is only
  "potm2611 - title". The first sentence often says "in the latest Picture
  of the Month", which goes stale; the owner reviews every PR, so it is
  left verbatim.
- **Credit lines can span two lines** (for example "… (ESA/Webb)" then
  "Acknowledgement: M. H. Özsaraç"). They are stored verbatim with the
  break and shown with `white-space: pre-line`.
- **Licence is recorded as "CC BY 4.0"** for robot picks. The owner should
  confirm it on https://esawebb.org/copyright.
- **First run:** with no POTM image in the gallery yet, only the 3 newest
  items are considered. Later runs consider everything newer than the last
  pick. Images rejected for brightness are downloaded again each week
  (about 2 MB); the size and aspect checks run before any download.
- **Focal points:** sharp reports the attention point on JPEG/WebP in an
  internal shrink-on-load scale that it doesn't expose (the first attempt
  gave x=1, y=1 for everything). It is now computed on the decoded
  thumbnail. The seed images keep their hand-set centres.
- `srcMobile` (the 960px variant) is now used by the static backdrop's
  `srcset`. The WebGL backdrop keeps the 1920px image.
- **One set of gallery rules.** `scripts/jwst/lib/validate.mjs` holds them;
  the data-integrity test and the robot's own tests both use it.
- **CI** also runs the e2e suite against a 12-image fixture gallery with
  new slots and a pin (`npm run test:e2e:gallery`, via the `JWST_GALLERY`
  build switch).
- **Owner, after pushing:**
  - Enable Settings → Actions → General → "Allow GitHub Actions to create
    and approve pull requests".
  - Run "JWST monthly image" once from the Actions tab (workflow_dispatch).

### Phase 8

- **Bug found and fixed: the porthole photo reloaded about 35 times a
  second, forever.** RocketRig's default texture loader was an inline arrow
  function, so it was new on every render. The photo effect depended on it,
  and each load re-rendered the rig, which reloaded the photo. It kept the
  canvas drawing even in a hidden tab. The new hidden-tab test caught it.
  The loader is now module-level; a regression test (written first, failing
  first) proves it loads once. Headless fps at About rose from ~19 to ~37.
- **Lighthouse (mobile, median of 3):** Performance 0.95, Accessibility 1,
  Best practices 1, SEO 1, LCP 2.3 s, TBT 50 ms. LCP was 2.8 s at first.
  The cause was not three.js: about 1 MB of off-screen JWST photos started
  downloading during the first render, because the bottom-up page puts
  them inside Chrome's lazy-load distance. Backdrop photos now get their
  src only after load, once within 1.5 screens (`useNearViewport`). The
  canvas also mounts only after load and idle.
- **CLS 0.101 (not a plan budget, just over the 0.1 "good" line).** Web
  fonts swapping in reflow the sections above the launch pad.
  - Font preloads fixed it in Chromium (CLS 0) but can't be written for
    every engine: WebKit only reuses a preload without `crossorigin`, while
    Chromium and Firefox need it, so one engine always downloads the fonts
    twice.
  - Browser scroll anchoring didn't help.
  - Left as is. An option for the owner: `font-display: optional` (no
    reflow, but first-time visitors may see fallback fonts).
- **Context loss:** losing the WebGL context switches to the static journey
  without a reload and warns exactly once. Tested in all three engines;
  the fixture now takes an allow-list for the warning a test provokes on
  purpose.
- **Hidden tab:** no frames are drawn while `document.hidden` (a frame
  counter on `window.__journeyFrames` in dev and e2e builds only).
- **Removed** unused dependencies: `@react-three/drei`,
  `@react-three/postprocessing`, `gsap` and `serve`, plus the tier
  settings nothing read. `PRODUCTION.md` (stale and duplicating
  DEPLOYMENT.md) is gone; README and DEPLOYMENT are rewritten.
- **SEO:** new 1200×630 `og-image.jpg`, cut from the launch-pad baseline by
  `scripts/make-og-image.mjs`; a journey description in og/twitter tags;
  sitemap lastmod updated. Tests check one h1, a heading for every section,
  canonical, OG and Twitter tags, the image being served, and the sitemap
  and robots files.
- **Textures:** a data test keeps every gallery image and the profile photo
  at or under 2048px.
- **e2e flake noted:** under four parallel workers WebKit once timed out on
  a click in a test that passes alone (twice in a row). Also once, in an
  ad-hoc probe outside the fixture, Chromium/SwiftShader printed "GL Driver
  Message (… Performance …)" warnings; not seen in any gated run. If either
  shows up in CI, CI retries once.
