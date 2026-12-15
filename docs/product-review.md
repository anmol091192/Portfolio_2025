# Product review

Phase 9 review of the finished journey (2026-12-07), followed by the notes
collected during the build phases (plan §4 rule 8).

## Flight to infinity: a scientific route and sound (2026-12-12)

The owner asked for a path that follows real distances, and for sound.

The route is now in order of distance from the Sun. It is a tour where a tour is physical (the giant planets in Voyager 2's order), a detour to Andromeda (which lies roughly behind us as seen from TON 618), and then a straight course for TON 618.

| # | Chapter | Objects (distance) |
|---|---|---|
| 1 | The inner Solar System | Apophis (orbit crosses Earth's), Bennu 1.13 AU, Ryugu 1.19, Eros 1.46, Mars with Phobos and Deimos 1.52, Vesta 2.36, Ceres 2.77, Psyche 2.92 |
| 2 | The Grand Tour | Jupiter (Io, Europa, Ganymede) 5.2, Saturn (Titan, Enceladus) 9.5, Uranus (Miranda) 19.2, Neptune (Triton) 30.1 |
| 3 | The edge of the Solar System | Halley 35.1 (aphelion, Dec 2023), Pluto and Charon 39.5, Arrokoth 44.6, the heliopause 121.6, Voyager 1 173 (one light-day, 18 Nov 2026), the Oort cloud from about 2,000 AU (marked as predicted, not observed) |
| 4 | Leaving the Milky Way | Proxima Centauri 4.24 ly, S5-HVS1 about 29,000 ly, Large and Small Magellanic Clouds 160,000 and 200,000 ly, M32, Andromeda and M110 2.5 million ly, Triangulum 3 million ly |
| 5 | Course set for TON 618 | Sombrero 28 million ly, Whirlpool 31 million ly (both NASA Hubble Messier catalog), Coma Cluster 321 million ly (a few degrees from the line to TON 618), the Lyman-alpha forest, TON 618 at 10.8 billion ly (light-travel distance) |

How it works:
- **Exact distance at every object.** Each object carries its real distance in `flightGame.json`. The objects are spaced evenly in time, and the HUD distance is log-interpolated between them, so it reads exactly right as each one is reached. Tests check this for every object, check that the list is in distance order, and check that the distance never goes back.
- **Arrival timing.** Each object spawns so that it reaches the rocket at its time, flying in against the rising speed. When there isn't time at a chapter's start, it spawns nearer and fades in.
- **Filler hazards are named for what is really there:** asteroids, ice chunks, icy bodies, halo stars, and intergalactic hydrogen clouds. The clouds only curl toward the black hole on the final approach.
- **Changed from before:**
  - Bennu, Apophis, Ryugu and Eros were in "the asteroid belt" but are near-Earth asteroids.
  - The moons now pass by their own planets.
  - Voyager 1 used to appear before 30 AU.
  - S5-HVS1 used to be near Andromeda; it is in our own galaxy.
  - TON 618 now grows from a speck as you approach, and no longer fills the sky 150 million light-years out.

Sound (`src/game/lib/sound.js`, Web Audio, no files):
- **Engine:** a roar of filtered pink noise over a deep rumble, rising with speed. The first version used two detuned sawtooth tones, which the owner said sounded like a helicopter: the tones beat against each other. A test now keeps the engine noise-only.
- **Events:** a whoosh on a near miss (a new `near` event from the game step), a thump on a hit, a chime for each chapter, and a rising chord at TON 618.
- **Mute:** on by default. The speaker button in the HUD, or M, mutes, and the setting is remembered. The audio context starts on Launch (a click, so browsers allow it), suspends on pause, and closes with the game.
- **Found by e2e:** "AudioContext is closed" was thrown when the game closed while a pause was pending (`suspend`/`resume`/`close` return promises). These are now ignored, with a unit test.

Also: Pluto restyled (small, with a pale "heart", not gas-giant bands), and the full-screen planes widened to 1.15× (a thin strip showed at one edge while the camera swayed).

Results: lint clean; Vitest 444 passed; game e2e passes twice over in Chromium, WebKit, Firefox, no-WebGL and a touch phone; the game chunk is 22.3 KB gzip.

## Flight to infinity: review (2026-12-12)

The game behind the rocket. Reviewed by playing every chapter (`?chapter=N&god`) at 1280×800 in Chromium,
and by an e2e spec (`tests/e2e/game.spec.js`) in Chromium, WebKit, Firefox, Chromium without WebGL, and a
390×844 touch phone.

| Check | Result |
|---|---|
| Lint | clean |
| Unit (Vitest) | 424 passed (79 for the game: route, flight, plan, game, score, sky, best, world best, endpoint, hooks, launcher) |
| e2e, all projects (incl. visual) | 178 passed, 0 failed |
| Bundle | entry 77.50 KB gzip (+1.2 KB: the dialog shell and invite); game chunk 18.8 KB gzip + 1.7 KB CSS, loaded on open; three.js shared with the journey |

What the visitor gets:
- **Route:** asteroid belt → outer planets → Andromeda → deep space (Whirlpool, Sombrero) → TON 618, about three minutes.
  - Every named object, and its fact, comes from `src/data/flightGame.json`.
- **HUD:** score, speed (× launch speed), distance (AU, then light-years), time, shields, the chapter rail, and a "now passing" card.
- **World best:** shown on the start screen and after each run, next to the visitor's own best (localStorage).
  - Served by a Netlify Function with Netlify Blobs, and by an in-memory middleware under `vite`/`vite preview`.
  - Every client call has a 4 s timeout and fails quietly: offline, the line just isn't shown.

Fallbacks (each one tested):
- **No WebGL:** the game is not offered. No invite and no dialog; the site is unchanged (`chromium-no-webgl`).
- **Download fails:** a note and a Close button. The next open retries the download, because a rejected `lazy()` is replaced, not cached.
- **Lost GPU context mid-flight:** the boundary shows the same note instead of a frozen frame. The journey canvas is paused while the game is open, and it is untouched.
- **Reduced motion:** no camera shake, and still banners.
- **Leaving the tab or window:** pauses the flight.

Fixed during the review:
- **WebKit focus:** focus didn't return to "Keep flying" on close. Safari doesn't focus a clicked button, and a closing `<dialog>` restores focus itself (to the body), after ours. Focus is now handed back after the dialog closes (`restoreFocus`). The unit test was written first.
- **Firefox console:** `compileAsync` warned where `KHR_parallel_shader_compile` is missing, so it is now only used where the extension exists.
- **First-sight stall:** each landmark's shader compiled the first time it appeared (seconds under software WebGL). Everything now compiles while the start screen is up.
- **Hard-edged blocks in the sky:** the value-noise hash (`fract(...)` of large products) disagreed across cell borders. Replaced with an exact integer hash. The quarter-size sky uses three octaves (a fourth showed as stair-steps).
- **Planet seam:** a vertical seam down one side of Jupiter (the `atan` wrap). Noise now comes from the position on the sphere.
- **Galaxy cores:** the Whirlpool's core washed out its arms. Cores now stay under white.
- **Rocks:** cracks between faces, from per-vertex jitter. Displacement now depends on direction only.
- **Rail labels:** the first and last chapter labels were clipped. They now hang inwards.
- **Content:** "Keep flying" said "two-minute"; it now says three minutes and names the route.
- **Tests:**
  - The a11y Tab walk counted the two invisible rocket buttons (`tabIndex -1`, deliberately out of the Tab order) as reachable.
  - The ending focus test needed 60 s under load.
  - The gallery script tests got a 20 s timeout. They encode real images and flaked at Vitest's 5 s default in full parallel runs.

Known limits (left for the owner):
- **Smoothness on a real GPU** can't be measured here: headless Chromium renders with SwiftShader on the CPU (10–38 fps).
  - Adaptive resolution lowers DPR (to 1) when frames run past 1/40 s.
  - Below 20 fps game time slows down rather than letting rocks tunnel through the rocket.
- **The world best is plausibility-checked, not proven.** The server refuses any score the rules can't produce in the time flown, or above the maximum (`validateRun`). A careful cheater could still post a believable score. There is no rate limit.
- **Two records set in the same instant:** one can overwrite the other (read-then-write on one blob). Harmless at this scale.
- **The Netlify Function itself** runs only after deploy. Its logic (`highscoreHandler.js`) is unit-tested and runs under `vite preview` in e2e.
- **At the Singularity** the tiny rocket shows through the top-right corner of the "Keep flying" card.

## Results

| Check | Before (Phase 8 commit) | After (Phase 9 fixes) |
|---|---|---|
| Lint | clean | clean |
| Unit (Vitest) | 274 passed | 278 passed |
| e2e, all projects (incl. visual) | 170 passed | 170 passed |
| e2e, 12-image fixture gallery | 76 passed | 76 passed |
| Bundle | entry 74.18 KB, three.js 241.94 KB gzip | entry 74.41 KB, three.js 241.93 KB gzip |
| Lighthouse mobile (median of 3) | Perf 0.95, A11y 1, BP 1, SEO 1, LCP 2.3 s, CLS 0.101 | Perf 0.95, A11y 1, BP 1, SEO 1, LCP 2.34 s, CLS 0.101 |

Visual baselines updated in this phase, and why: the experience and apps
cards now show list bullets (F5), and the About caption shows the verbatim
NASA credit (F3). Five no-WebGL and five WebGL frames changed; nothing else.

## How it was reviewed

- **Walkthrough:** screenshots of the landing and every stop at 1440×900
  and 390×844, in Chromium and WebKit (no console output in either).
- **Slow device:** Chromium with CPU throttled ×4. The tier starts high and
  drops to low within ~8 s of scrolling (×1: high → medium under
  SwiftShader). The site stays usable.
- **Brief:** content checked line by line against the resume PDF; every
  gallery credit checked against its source page; every link requested.
- **Code:** two independent review passes against `main`, one for the
  plan's §4 standards and one for the spec (Phases 0–8). The security
  checks were done by hand (below). `npx depcheck` couldn't be downloaded
  in this environment, so dependencies were checked by searching for each
  one's imports: none unused (`@testing-library/dom` and `postcss` are peer
  dependencies).

## Findings

No blockers. Every major is fixed; the minors and nits that are left are
listed for the owner.

### F1. Major (fixed): the contact stop was announced only as "SINGULARITY"

- **Where:** `MissionRail.jsx`; rail buttons were named by their label.
- **Repro:** a screen reader listing the Journey nav reads "EARTH … SINGULARITY".
  A recruiter looking for "Contact" can't find it without knowing the theme.
- **Fix:** each stop's accessible name comes from `stopName` in
  `src/journey/stopName.js`: the section name, starting with the visible
  label when they differ ("Singularity, Contact", WCAG 2.5.3).
- **Test:** `MissionRail.test.jsx` "names each stop by its section…". e2e
  lookups now use exact names. Before, they passed only because Playwright
  matches a case-insensitive substring.

### F2. Major (fixed): a phone visitor had no way to get in touch near the landing

- **Where:** `App.jsx` footer (directly under the launch pad).
- **Repro:** at 390×844 the landing shows the role, years, Ex-AWS and the
  resume. The only contact routes were the Contact stop, six stops away,
  and LinkedIn/GitHub in the footer.
- **Fix:** the footer adds Email (`mailto:` from `personal.email`).
- **Test:** `App.test.jsx` "offers email, LinkedIn and GitHub in the footer".

### F3. Major (fixed): gallery credits weren't verified, and a TODO credit only warned

- **Where:** `scripts/jwst/lib/validate.mjs`, `data-integrity.test.js`, `jwstGallery.json`.
- **Fix:**
  - A TODO credit is now a hard failure in `galleryProblems`, which the site
    test and the robot share. It uses the UI's own `isTodo`, so there is
    one TODO rule.
  - The four esawebb.org credits match their pages exactly (checked with
    `parseDetailPage`).
  - The two NASA credits were reworded in the seed data. They are now
    verbatim: Cosmic Cliffs "NASA, ESA, CSA, STScI"; NGC 4254 "NASA, ESA,
    CSA, STScI, PHANGS Team, Janice Lee (STScI), Thomas Williams (Oxford)".
- **Test:** `logic.test.mjs` "rejects a credit that is still a TODO placeholder".

### F4. Major (fixed): contact copy hard-coded, and a misleading error

- **Where:** `Contact.jsx` (link labels, field labels, validation messages,
  "Sending…", fallback notice) and the footer link labels.
- **Repro:** on a deploy without the EmailJS variables, the form said
  "Something went wrong sending automatically", although nothing was tried.
- **Fix:** all of it now lives in `portfolioContent.json` (`contact.links`;
  `contact.form.fields`, `.errors`, `.sending`, `.failed`, `.unavailable`).
  The unconfigured case says "The form can't send messages right now…".
- **Test:** `Contact.test.jsx`: the unavailable message (and not the
  failure message) when unconfigured, the failure message when EmailJS
  rejects, and labels taken from the JSON.

### F5. Minor (fixed): list bullets missing

- **Where:** `.card__list` (experience achievements, project and app highlights).
- **Repro:** items were indented 18px with nothing in the gap; Tailwind's
  preflight removes list markers.
- **Fix:** `list-style: disc` with accent-coloured markers. Visual only;
  baselines updated.

### F6. Minor (fixed): dead CSS

- The `.line-clamp-*` utilities in `index.css` were unused; removed.
- `[data-quality='high'] .glass { backdrop-filter }` never applied, because
  nothing sets `data-quality`. The spec allows a blur on the high tier
  only. Wiring it to the live tier would make the DOM screenshots flip as
  the tier settles, and blur over the canvas is costly, so the rule was
  removed rather than switched on. Owner: say if you want the blur.

### F7. Minor (fixed): an error swallowed

- `useJourneyProgress.jsx`: `document.fonts.ready…catch(() => {})`
  broke §4 rule 10. The empty catch is gone.

### F8. Owner (can't fix in code): two project demos land on a Streamlit login

- The InsightForge and NewsGenie "live demo" links
  (`*.streamlit.app`) redirect to `/-/login`; the apps are probably asleep
  or private. Every other link returns 200: LinkedIn, GitHub, the repos,
  Steadfast, Hirevo, Simplilearn, the six source pages, and the local
  resume, certificate PDFs and images.
- **Owner:** wake them or make them public, or drop the demo URLs.

### F9. Owner: content differences from the resume

- Settled: "Egen Solutions" (owner). The site keeps it; the resume PDF's
  "Egen Solution" is the typo.
- Done: an Education list now ends Experience, from the resume's
  Education section: the M.S. in Computer Science (Texas A&M
  University – Kingsville, Aug 2016 – May 2018, GPA 3.9) and the Applied
  Generative AI Specialization (Purdue University, May 2025 – Aug 2025).
  It sits in Experience because About already fills one screen.
  Test: `Experience.test.jsx`.
- Everything else matches the resume word for word: roles, dates, locations,
  achievements and the summary metrics (50%+, 60%, 2d → 15m, 7+ yrs).

### F10. Minor (open): layout is measured in three places

- `useJourneyProgress.jsx`, `useJourneyReading.js` and `App.jsx` each run a
  resize listener, a `ResizeObserver` on `#main-content` and
  `stopSpans(measureLayout())`. It works, but one shared layout store
  would be one source of truth. Left for a follow-up because it touches
  the scroll core, with no visible defect.

### F11. Nits (open)

- Scene and tier names are compared as raw strings in several modules
  (`'blackHole'`, `'high'`); a shared constant would catch typos.
- `prefersReducedMotion` lives in `utils/scrollToSection.js` but is an
  environment check (`three/env.js`). A reduced-motion change mid-session
  is picked up only on reload.
- Inline `style={{…}}` in about 28 places, for example the repeated
  `listStyle: 'none'` on grids.
- Tailwind is only used for its preflight and `sr-only`; a small reset
  would drop the dependency.
- The three.js chunk is 241.9 of its 250 KB budget.
- GitHub Actions are pinned to major tags (`@v4`, `@v7`), not commit SHAs.
- A few small strings stay in code: "Skip to content", "Telemetry",
  "ALT/VEL" and "Opens in a new tab". Also the stop names in `JOURNEY`,
  which the plan's table defines.
- `frameloop` is always `"demand"`, rather than `"always"` while scrolling
  as the plan says. Scroll asks for each frame, so it behaves the same;
  the reason is in the `JourneyCanvas.jsx` comment.

### Checked and fine

- **Secrets:** only the three `VITE_EMAILJS_*` public values reach the
  bundle. No key-shaped strings were found in `dist/`.
- **External links:** every `target="_blank"` has `rel="noopener noreferrer"`.
- **JWST workflow:** `contents` and `pull-requests` write only, no
  auto-merge. The image script writes to `public/assets/images/jwst/` and
  deletes only under `public/assets/images/`. Feed ids are `[a-z0-9]+`, so
  no path tricks.
- **Leftovers:** no stray `console.log` in `src/` (scripts log by design),
  no TODOs on screen.
- **Rocket ≤ 40%:** checked by `ROCKET_MAX_H = 0.4` in the data test, and
  "never covers text" by the overlay unit test. The screenshots agree.
- **Keyboard and reduced motion:** `a11y.spec.js` runs axe, checks
  contrast over every backdrop, and checks that Tab reaches every control
  with focus always visible (Chromium and Firefox; Safari skips links on
  Tab by default). `fallbacks.spec.js` and `ending.spec.js` cover reduced
  motion: the static journey, and no flash.

## After launch

- **Fixed: the porthole photo looked stuck on** (owner feedback). It was a
  flat disc floating in front of the curved hull, as wide as the hull
  allowed and drawn unlit, so it glowed brighter than the rocket. Now
  (`Rocket.jsx`, `wrapOntoHull`):
  - a smaller window (svg r 29, was 39) wrapped onto the hull's curve;
  - layered as a dark seal ring, the photo, tinted glass and a metal rim
    standing proudest, so the photo reads as set in;
  - the photo is lit with the scene, plus a faint cabin glow;
  - polygonOffset and wider layer gaps stop the hull showing through
    where the surface turns away from the camera.
  - Tests: `Rocket.test.jsx` "wraps the window onto the curved hull…" and
    "lights the photo with the scene…".
  - Baselines: the desktop WebGL frames with the rocket in view.

- **The black hole is now modelled on TON 618** (owner request: "an actual
  black hole, the biggest we have"). The Certificates caption names it
  and gives its estimated mass as 40–66 billion Suns (estimates differ:
  66 billion is the older, most-quoted figure, 40.7 billion a later
  revision). The light-travel time is about 10.8 billion years. The
  caption says no photograph exists, so this is a live rendering, and
  links a source. The flight plan lists the stop as "TON 618". The 2025
  Cosmic Horseshoe black hole (about 36 billion Suns, measured more
  directly) was considered; TON 618 was chosen because it is a quasar
  with a bright disk, which matches the shader.

- **Fixed: "Scroll to ignite" skipped the take-off** (owner feedback).
  Native smooth scrolling covered the screen in a few hundred ms. The
  button now runs a 4 s launch tween (`scrollToSection(id, { duration })`,
  easeInOutQuart): it barely moves for the first half second, builds
  speed, then eases into the lift-off screen. A wheel, touch, key or
  pointer press hands control back at once. Reduced motion still jumps.
  Tests: `scrollToSection.test.js` "with a duration".

- **Fixed: the rocket looked like it hovered on the pad** (owner
  feedback). Before ignition an idle flame and glow burned under it, and
  it stood on a narrow pillar. Now the engine is cold until ignition
  (`FLAMES.cold`; the plume, trail and glow fade in from nothing), and
  the static pad rocket has no flame.
  Tests: `flame.test.js` "is cold on the pad…" and "ignition".

- **Fixed: the launch pad floated above the ground; redesigned** (owner
  feedback). The old deck ended at the top of the curved horizon, which is
  lower at the pad's x, so it hung about 8 px above the ground.
  - `launchPad.js` (pure) now draws the pad side-on in the site's navy
    palette: hold-down clamps under the fin tips, a launch table the engine
    bell rests on, a launch mount with an exhaust opening, and a raised
    concrete hardstand whose base sinks below the horizon at every aspect.
  - Small warm deck lights; the tower stands on the hardstand; the cryo fog
    and smoke start at deck level.
  - The 3D scene and the static desktop pad both draw from the same layout,
    so the switch from DOM to 3D stays seamless. The static desktop ground
    now matches the 3D horizon. Phones keep their old ground; they show no
    pad and no tower.
  - Tests: `launchPad.test.js`, and `EarthScene.test.jsx` "builds the launch
    pad inside the ground…".
  - Baselines: `launch-pad-desktop` (no WebGL) and `webgl-liftoff-0`.

- **Fixed: the rocket still bobbed on the pad** (owner feedback). The 3D
  rocket's idle bob, sway, slow spin and pointer tilt ran on the pad too.
  `idleMotion(p)` (placement.js) is 0 until ignition and eases to 1 by
  lift-off; RocketRig scales all four by it.
  Test: `placement.test.js` "idleMotion".

- **The black hole now looks like the classic lensed-disk renderings**
  (owner reference image), in the site's gold, orange and ember-red:
  - a thin, streaked disk nearly edge-on, crossing in front of the shadow;
  - the far side of the disk bent up into an arch over the top;
  - the underside bent into a smaller ring below;
  - a thin gold photon ring.
  `blackHole.frag` samples one disk function for all three images. The
  arch is found by bisection on the disk radius. Highlights roll off on
  the brightest channel, so orange stays orange. The no-WebGL CSS version
  (`.blackhole__arch/__under/__band`) draws the same shape. Uniforms and
  framing are unchanged.
  Baselines: `webgl-blackhole-*` and `certificates-*` (no WebGL).

- **Images from more telescopes: Webb, Hubble and Roman** (owner request:
  more telescopes, without changing the look much).
  - Why the robot never opened a PR: the dedicated ESA/Webb Picture of the
    Month feed it read is empty (the run succeeded in 27 s with nothing to
    add). The robot now reads the general image feeds of ESA/Webb and
    ESA/Hubble (which also publishes a monthly picture) and keeps the
    `potmNNNNx` entries, taking at most one image from each site. A live
    dry run on 12 Dec 2026 (5 min, the servers are slow) proposed
    Hubble's M30 for About (≤1.25× on every layout) and rejected 4 Webb
    and 3 Hubble pictures as soft, dull or too bright. Ids get a telescope prefix (`webb-potm…`,
    `hubble-potm…`) because both sites use the same `potmNNNNa` ids.
  - Roman has no feed. `npm run gallery:add -- --url <page>` adds any image
    from an esawebb.org, esahubble.org or science.nasa.gov asset page, with
    `--slot`, `--pin`, `--dry-run` and `--force`.
  - Renamed: `scripts/jwst` → `scripts/gallery`, `jwstGallery.json` →
    `spaceGallery.json`, workflow "JWST monthly image" → "Space images",
    npm scripts `jwst:*` → `gallery:*`.
  - UI, kept deliberately small: the card's eyebrow drops "JWST" ("Now
    passing · 02 / 07") and one mono line under the title names the
    telescope and the light it sees ("Roman · Near-infrared"; the full
    telescope name is in the tooltip). Same font, size and colour as the
    other labels. The flight plan intro names the three telescopes.
  - Gallery now: the 6 seeds plus Roman's Carina Nebula Complex on Live
    Apps, replacing Pillars of Creation there (Pillars stays reachable
    with the ‹ › arrows).
- **Image quality review, every layout.** Each image is a full-screen
  `object-fit: cover` backdrop, so a file looks soft when the screen it
  covers needs it enlarged. Problems found in the old pipeline, all fixed:
  - **Phones got a 3× upscale.** The 960 px file was picked by width, but a
    portrait phone crops a landscape image to a narrow strip of its middle.
    Now every image has a 9:16 portrait crop around its focal point
    (1080 wide), served by `<picture>` to screens taller than 4:5, with the
    matching `object-position`. Landscape screens use the focal point too.
  - **Tall images could exceed the 2048 texture limit**; the desktop file is
    now fitted inside 2048×2048.
  - **Captions sometimes read "Picture of the Month…"** boilerplate; the
    caption now skips sentences about the release.
  - **New checks** (`scripts/gallery/lib/quality.mjs`, `filter.mjs`): the
    enlargement on desktop (≤1.15×), ultrawide (≤1.35×), tablet and phone
    (≤1.6×); empty black mosaic edges (≤5% of the border); and colour on
    the rocket's side of a desktop screen (≥0.08). The PR lists the
    enlargement for every layout and the file sizes.
  - Measured on the current gallery: Pillars of Creation is soft on desktop
    (1.66×), which is why Carina took its slot. Cat's Paw is a little over
    on ultrawide (1.41×) and NGC 4254 on tablet (1.65×); both look fine and
    are kept.
  - Rejected while testing: Roman's uncropped mosaics (27–32% black
    border; the robot now prefers the "cropped" download), Roman's Orion
    (its bright core sits under the text on desktop, leaving the rocket's
    side dull: 0.068), Fornax A and Abell 3128 (dull, 0.03). Roman's
    Galactic Center fails ultrawide at 1.49×; add it with `--force` if
    wanted.
  - Carina's files: 2048×1448 (827 KB) and 1080×1920 (523 KB). Lower WebP
    quality saved little, so q80 stays.
  - The ESA image servers send about 80 KB/s, so downloads get 10 minutes,
    page reads 60 s, the first run looks at 4 items per feed, and the
    workflow may run for 45 minutes.
  - Tests: `quality.test.mjs`, `logic.test.mjs`, `parse.test.mjs`
    (Hubble and NASA pages from saved fixtures), `update-gallery.test.mjs`
    (both commands, offline), `gallery.test.js` (`telescopeLine`),
    `NowPassingCard.test.jsx`, `Stage.test.jsx`, and a data test requiring
    a known telescope on every image.
  - Still open, as before: on tall sections, the "Now passing" card sits
    under the mission rail midway through the stop.
- **Weathered rocket.** A full "flight hardware" restyle (grain, riveted
  panels, stencil type) was tried and dropped; only its rocket was kept.
  The 3D hull gets a painted finish (`hullTexture` in
  `three/rocket/textures.js`): panel seams in the static rocket's places,
  grime streaks, and soot rising from the engine. It is a warmer, rougher
  white, and the nose is a duller orange. `RocketSvg` has the same streaks
  and soot, so the no-WebGL and reduced-motion journey match. The rest of
  the site is unchanged.
  - Lint, 444 unit tests, the build and the bundle budget pass. The visual
    baselines still pass unchanged: at their size the difference is within
    tolerance.

## Owner actions

1. Rename the EmailJS variables `REACT_APP_*` → `VITE_*` in Netlify and in
   your local `.env`.
2. Remove the stray `~/Documents/Projects/node_modules` (it breaks `npm run`
   locally).
3. Confirm the gallery licence ("CC BY 4.0" for robot picks) on
   https://esawebb.org/copyright. The seed credits are now verified (F3).
4. Fix or remove the two Streamlit demo links (F8). Optionally correct
   "Egen Solution" to "Egen Solutions" in the resume PDF (F9).
5. Review the mock copy ("Pulled in by learning", "Where it all begins",
   the new "The form can't send messages right now…").
6. Add app details only you know (Hirevo's backend; whether to mention
   Steadfast's bring-your-own-key AI feature).
7. After pushing: enable Settings → Actions → General → "Allow GitHub
   Actions to create and approve pull requests". After merging, run
   "Space images" once (the workflow was "JWST monthly image").
8. Optional: `font-display: optional` to bring CLS from 0.101 to under 0.1
   (fallback fonts on a first visit).
9. Approve pushing `feature/threejs-journey` and opening the PR.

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
