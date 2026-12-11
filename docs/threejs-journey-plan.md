# Implementation plan: three.js "Launch to the Singularity" portfolio

This is the build plan for turning this portfolio into a scroll-driven three.js journey.
It is written for the agent that will implement it. Work through the phases in order.
Each phase ends in a working, buildable, tested site, so work can stop after any phase.

- **Repo:** this repository (`bottom-up-portfolio`, React 19 on Create React App, Tailwind 3). There are **no automated tests today**.
- **Live site:** https://anmolk.dev (Netlify). Side projects live at https://steadfast.anmolk.dev and https://hirevo.anmolk.dev.
- **Approved visual mocks:** https://claude.ai/artifact/4ERVRmfFL1qJUfkdydiKCV (canvas, top row "v3"). If you can't open it, everything you need from it is written down in [Visual spec](#2-visual-spec) below.
- **State at hand-off:** the branch `feature/threejs-journey` already exists (created from `main`, no commits yet). The working tree is clean apart from the untracked `docs/` and `.mcp.json`. Don't commit `.mcp.json`.

## Contents

0. Ground rules
1. Target experience
2. Visual spec
3. Tech decisions
4. Engineering practices (from this project)
5. Testing strategy and the regression gate
6. Phases 0–8 (build), each with its own **Tests** list
7. Phase 9: product review and fixes
8. Owner actions, file map

---

## 0. Ground rules

1. Work on the branch `feature/threejs-journey`. At the end of each phase, once its gate passes (§5), make one **local** checkpoint commit. **Nothing is pushed and no PR is opened** until Phase 9 (product review) is finished and the owner says so.
2. Keep the core theme. This is a **bottom-up** site: the page starts at the bottom (Earth) and the visitor scrolls **up**. Scrolling up makes the rocket fly up. Do not flip this.
3. The portfolio content comes first. The rocket and the 3D scene take about **30–40% of the visual focus**; the information panels take the rest. When in doubt, make the rocket smaller.
4. All copy comes from `src/data/portfolioContent.json`. Don't hard-code text in components, and don't invent facts (dates, metrics, tech stacks). Where data is missing, add a clearly marked `TODO` field and tell the owner. The UI must **never render a `TODO` string**: hide fields whose value starts with `TODO`.
5. Never read, print or commit `.env`. Only edit `.env.example`.
6. Every phase must pass the regression gate in §5 before you commit it.
7. Honour `prefers-reduced-motion` and the no-WebGL case at every step (see Phase 8). The site must stay fully usable with no 3D at all.
8. **Node version.** The owner's machine currently has Node 18.20.8, which is end-of-life and too old for current Vite/Vitest. Use **Node 22 LTS**. If `node -v` is below 20 and `nvm` is available, run `nvm install 22 && nvm use 22`; otherwise stop and ask the owner to install it. Pin it with `.nvmrc` (`22`), `"engines": { "node": ">=20" }` and `NODE_VERSION = "22"` in `netlify.toml`.
9. At the end of each phase, send the owner a short summary: what changed, tests added, screenshot baselines updated (and why), and any new owner TODOs.

---

## 1. Target experience

The visitor starts on a launch pad on Earth. Scrolling up launches the rocket. It flies past real James Webb Space Telescope (JWST) images, one for each section. It falls into a black hole and ends at the Singularity, where the contact form is.

### Narrative order (bottom of the page → top)

| # | Section id | Rail label | Scene / backdrop | Rocket placement (desktop) | Content |
|---|---|---|---|---|---|
| 1 | `home` | EARTH | Earth launch pad at dusk (3D) → lift-off | Right side, small, on the pad; then centre-left during lift-off | Name, title, tagline, 3 highlight cards, "Scroll to ignite", "Download resume". Second screen: telemetry + **Flight plan** list |
| 2 | `about` | ABOUT | JWST slot `about` (now: Cosmic Cliffs) | Left, ~100px wide, tilted 20° | About text, 3 metric cards, skill chips, "Now passing" caption card |
| 3 | `experience` | EXPERIENCE | JWST slot `experience` (now: Herbig-Haro 211) | Left, tilted ~36° | Timeline of 4 roles, current one highlighted with 2 achievements |
| 4 | `projects` | PROJECTS | JWST slot `projects` (now: Cat's Paw Nebula) | Left | Existing GitHub project cards, restyled |
| 5 | `apps` (**new**) | LIVE APPS | JWST slot `apps` (now: Pillars of Creation) | Left, "docking" | Steadfast and Hirevo cards with "Launch app" buttons |
| 6 | `certificates` | CERTIFICATES | **Black hole** (live shader, not a JWST image) | Small, being pulled toward the disk | 5 Purdue certificates, specialization highlighted |
| 7 | `contact` | SINGULARITY | **Singularity** (radial light streaks, white flash) | Tiny, dissolving into light | Contact links, EmailJS form, "Relaunch from Earth" |

Why `apps` sits at #5 and not directly before Contact: the black hole and the Singularity are one closing sequence. Live Apps is the last stop in normal space, just before the visitor falls in. If the owner wants it elsewhere, it's a one-line change in `SECTION_ORDER` and the journey config.

In the DOM, sections stay in **reverse** order (contact at the top of the page, home at the bottom), as they are now in `src/App.js`. `SECTION_ORDER` in `src/hooks/useActiveSection.js` stays the single source of truth for narrative order. Add `'apps'` between `'projects'` and `'certificates'`.

---

## 2. Visual spec

Reuse the existing design tokens. Don't introduce a new look.

- **Fonts** (already installed via `@fontsource`): Instrument Serif for display text, Inter for body text, JetBrains Mono for labels, telemetry and eyebrows.
- **Colours:**
  - Navy ground `#05080F` / `#0D1B2A` / `#1B263B`.
  - Text `#EEF3FB`, muted text `#C4D2EA`, labels `#9CC4FF`.
  - Accent space-blue `#4DA6FF` / `#1A5FB0`.
  - Rocket nose and launch-glow orange `#E8935A`.
  - The ending uses gold `#FFCF8A`: from Certificates onward, the rail, labels and buttons switch from blue to gold.
- **Glass panel:** `background: rgba(14,24,42,0.6); border: 1px solid rgba(160,185,230,0.25); border-radius: 12–18px`. Add a backdrop blur only when the quality tier is high (blur is expensive over a WebGL canvas).
- **Layout (desktop ≥1024px):** the rocket zone is the left ~35% of the screen and the content panel is the right ~60% (`left: ~37vw; max-width: 760px`). On the launch pad it is mirrored: content on the left, rocket on the right.
- **Image legibility:** behind every content panel, a horizontal gradient goes from transparent on the rocket side to `rgba(5,8,15,0.9)` on the content side. Body text must meet 4.5:1 contrast.
- **Mission rail:** a horizontal rail along the bottom of the screen with 7 stops (labels in the table above). Done stops are filled, the current stop is white, and a line fills up to the current stop. Clicking a stop scrolls to that section. It replaces `AltitudeGauge` (reuse its logic: `useActiveSection`, the shared scroll subscription, keyboard support, and the 32px+ hit targets added in the last fix).
- **"Now passing" card:** a small glass card at the bottom-left of each JWST section. It shows `JWST 0n / 0N`, the image title, a one-sentence caption, the **credit line** (required, see Phase 7) and ‹ › buttons that step through the gallery. It replaces `ImageInfoOverlay`.
- **Rocket "AK-01":** see Phase 4.
- **Mobile (<768px):** the rocket sits top-centre at about 22vh tall, and the content stacks below it, full width. The rail turns into a compact top bar showing the current stop name and a progress line. Heavy effects are off.

---

## 3. Tech decisions (decided, don't re-litigate)

| Concern | Decision | Why |
|---|---|---|
| Build tool | **Migrate CRA → Vite** in Phase 0 | CRA is deprecated. Vite handles three.js, GLSL `?raw` imports and code-splitting cleanly |
| 3D | `three`, `@react-three/fiber` (the version that supports React 19), `@react-three/drei`, `@react-three/postprocessing` | Declarative three.js inside the existing React app |
| Scroll | One normalised journey progress value (0 = Earth, 1 = Singularity), computed from the existing `useScrollProgress` singleton. Use `gsap` + `ScrollTrigger` only for scrubbed timelines (lift-off, black-hole entry) | A single source of scroll truth (the codebase already consolidated scroll listeners in Phase 5a) |
| Canvas | **One** fixed, full-screen `<Canvas>` behind the DOM (`position: fixed; inset: 0; z-index: 0; pointer-events: none`). DOM sections scroll on top of it (`z-index: 10`) | Text stays in the DOM: SEO, accessibility and LCP stay intact |
| Rocket model | **Procedural** (three `LatheGeometry` + `ExtrudeGeometry`), built from the same profile as the mock's SVG. No GLTF file | Matches the approved design exactly, a few KB, no asset pipeline |
| Black hole | A 2D analytic fragment shader on a full-screen quad (shadow + front disk band + lensed ring), not ray-marched | Cheap on phones, matches the mock. A ray-marched version is a stretch goal |
| Monthly images | GitHub Actions cron → Node script → **pull request** → Netlify deploys when the PR is merged | Static, no runtime API calls, and the owner approves each image |
| Unit/component tests | **Vitest** + jsdom + React Testing Library + `@testing-library/jest-dom` (already installed) | Comes with Vite; RTL is already a dependency |
| 3D scene tests | `@react-three/test-renderer` for scene-graph checks (no GPU needed) | Lets you test the rocket's parts and disposal in Node |
| End-to-end / regression | **Playwright** (`@playwright/test`), Chromium + WebKit + Firefox projects, with `@axe-core/playwright` for accessibility | Real browser, real WebGL (SwiftShader in headless Chromium), screenshots |
| Lint | ESLint flat config with `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, `eslint-plugin-react-refresh` | Replaces the `react-app` config that CRA provided |

Install the latest versions. Before writing code, check that the installed `@react-three/fiber` major version supports React 19.

---

## 4. Engineering practices (from this project)

These come from how this codebase is already written and from its commit history. Follow them.

1. **One source of truth.** `SECTION_ORDER` for narrative order, `portfolioContent.json` for copy, `JOURNEY` for journey settings, `jwstGallery.json` for images, and the shared scroll singleton in `useScrollProgress.js` for scroll. Never add a second `window` scroll listener or a second list of sections. Derive, don't duplicate.
2. **Functional core, thin shell.** Put every piece of maths and decision logic in plain, pure functions in their own modules: progress mapping, interpolation, the quality-tier choice, telemetry, the lift-off timeline, shader uniforms, gallery rotation. React components and three.js objects only call them. This is what makes the 3D work testable.
3. **Comments explain *why*, not what.** The existing hooks show the style: they record the bug or constraint behind a decision (see the threshold comment in `useActiveSection.js`). Do the same for anything non-obvious, especially shader tricks and performance choices.
4. **Correct from the first render.** A past bug read reduced motion from a ref that was only set in an effect, so it was wrong on first paint. Read environment flags (reduced motion, WebGL support, quality tier) with lazy `useState` initialisers or synchronous checks, not effects.
5. **Accessibility is a feature, not a pass at the end.** Touch targets ≥ 44px (the rail dots use a 32px visual target inside a larger hit area, as now), visible focus, `aria-current`, labelled buttons, 4.5:1 contrast.
6. **Clean up after yourself.** Dispose every three.js geometry, material, texture and render target that you create by hand. Remove listeners and observers in effect cleanups. Don't use `setInterval` for animation: use `useFrame` or the scroll singleton.
7. **Small, focused modules.** One component or one concern per file, colocated with its test (`Foo.jsx` + `Foo.test.jsx`). No speculative abstractions, and no new dependencies beyond §3 unless the commit body says why.
8. **Stay inside the phase.** Don't refactor unrelated code. If you spot something, write it in `docs/product-review.md` under "Noticed during build" for Phase 9.
9. **Delete dead code** in the same phase that makes it dead (old components, unused hooks, unused CSS in `App.css`).
10. **Fail soft and loud once.** If WebGL, a texture or a shader fails, fall back to the static version, log one `console.warn`, and don't retry in a loop. Never swallow an error silently.
11. **Commit messages** follow the existing style: subject `Phase N: <short summary>` and a body that explains *why*: root causes, trade-offs, and which tests prove it. End with the attribution trailer from the session instructions.
12. **Test first for pure logic.** For each pure function, write the failing test, then the code (the `tdd` skill describes the loop). For UI and visuals, write the test alongside.

---

## 5. Testing strategy and the regression gate

### Layers

| Layer | Tool | What it covers | Where |
|---|---|---|---|
| Unit | Vitest | Pure functions: selectors, progress maths, interpolation, tier choice, telemetry, timelines, uniforms, gallery parser/filter/rotation | `src/**/*.test.js`, `scripts/**/*.test.mjs` |
| Data integrity | Vitest (Node) | The JSON files and `JOURNEY` agree with each other and with the files on disk | `src/data/data-integrity.test.js` |
| Component | Vitest + RTL | Each DOM component's behaviour and accessibility (roles, labels, keyboard, links) | next to each component |
| Scene graph | `@react-three/test-renderer` | 3D components build the right parts and dispose them | next to each 3D component |
| End-to-end | Playwright | The whole site in real browsers: navigation, fallbacks, form, console errors, layout overflow, axe | `tests/e2e/*.spec.js` |
| Visual regression | Playwright screenshots (tagged `@visual`) | Each section at 1280×800 and 390×844 | `tests/e2e/visual.spec.js` |
| Budgets | `scripts/check-bundle-size.mjs`, Lighthouse CI | JS chunk sizes; performance, accessibility and SEO scores | from Phase 3 and Phase 8 |

### Making 3D testable

- Add two query parameters, read only in dev and test builds or behind a flag that production ignores:
  - `?p=<0..1>` pins journey progress (scrolls to the matching position).
  - `?freeze` stops the clock (`uTime`, idle bob, flicker, star twinkle) so screenshots are deterministic.
- Visual tests always use `?freeze` plus a fixed `p`, `deviceScaleFactor: 1` and animations disabled, and allow a small pixel tolerance (`maxDiffPixelRatio: 0.02` for WebGL frames, `0.01` for DOM-only frames).
- Screenshot baselines are rendered on the owner's macOS. Font rendering differs on Linux, so CI runs every e2e test **except** `@visual` (`--grep-invert @visual`). Visual tests run locally as part of the gate.

### Scripts (added over the phases)

```
npm run lint          # eslint
npm test              # vitest run (unit + data + component + scene)
npm run test:watch    # vitest
npm run test:e2e      # playwright test (builds and serves `vite preview` via webServer)
npm run test:visual   # playwright test --grep @visual
npm run test:size     # node scripts/check-bundle-size.mjs (from Phase 3)
npm run verify        # lint && test && build && test:size && test:e2e  ← the gate
```

### The regression gate (every phase, before the checkpoint commit)

1. `npm run verify` passes, and the visual tests pass.
2. **Every test from earlier phases still passes.** Don't delete or weaken an earlier test to make a phase pass. If a test is genuinely obsolete because the feature was intentionally replaced (for example `AltitudeGauge` → `MissionRail`), replace it with a test for the new behaviour in the same commit and say so in the commit body.
3. Screenshot baselines change **only** when the visuals changed on purpose. Regenerate them with `--update-snapshots`, look at every changed image, and list the changed baselines in the commit body.
4. No new console errors or warnings in the e2e run (a shared fixture fails any test that logs one).
5. Coverage for pure-logic modules (`src/journey/`, `src/three/**/lib/`, `scripts/jwst/lib/`) stays at ≥ 90% lines (`vitest --coverage` with `@vitest/coverage-v8`). Don't chase coverage on JSX or shaders.
6. Every bug fixed during a phase gets a test that failed before the fix.

### CI

In Phase 0, add `.github/workflows/ci.yml`, run on pull requests and pushes to `main`: checkout → Node 22 → `npm ci` → `npx playwright install --with-deps chromium` → `npm run lint` → `npm test` → `npm run build` → `npm run test:size` (once it exists) → `npm run test:e2e -- --project=chromium --grep-invert @visual`. Upload the Playwright report as an artifact when it fails. This is the permanent regression net once the branch is merged.

---

## Phase 0: Prep, test harness and Vite migration

**Goal:** the same site, now built with Vite, with a regression suite proving nothing changed.

1. Check Node (§0 rule 8). Run `npm run build` on the CRA setup and note the bundle sizes as the baseline.
2. **Characterisation tests first, on the CRA build, before migrating.** Install `@playwright/test` and `@axe-core/playwright`, and write the e2e suite against the current site (`npm run build`, then serve `build/` on a fixed port). It must pass on CRA before you touch the build. See Tests below.
3. Migrate to Vite:
   - Add `vite` and `@vitejs/plugin-react`. Move `public/index.html` to `index.html` at the root with `<script type="module" src="/src/index.jsx">`, and replace `%PUBLIC_URL%` with `/`. Rename files that contain JSX to `.jsx`.
   - Environment variables: rename `REACT_APP_EMAILJS_*` to `VITE_EMAILJS_*` and read them with `import.meta.env`. Update `.env.example`, `DEPLOYMENT.md` and `EMAILJS_SETUP.md`. **Tell the owner they must rename these three variables in the Netlify dashboard and in their local `.env`** (you may not open `.env`).
   - Scripts: `dev`, `build` (output `dist`), `preview`, `test` (vitest), `lint`. Remove `react-scripts`, `web-vitals` (if unused) and the `eslintConfig` block; add the ESLint flat config from §3.
   - Vitest: `environment: 'jsdom'`, a `src/setupTests.js` that imports `@testing-library/jest-dom/vitest` and stubs `matchMedia`, `IntersectionObserver` and `scrollTo` (jsdom lacks them).
   - Add `netlify.toml` with `command = "npm run build"`, `publish = "dist"` and `NODE_VERSION = "22"`, so the deploy settings live in the repo.
4. Point the e2e suite at `vite preview`. It must pass **unchanged**; that's the proof the migration is safe.
5. Update domain references: grep for `netlify.app` (`package.json` homepage and author URL, `public/sitemap.xml`, `public/robots.txt`, canonical/OG/JSON-LD in `index.html`, `README.md`, `PRODUCTION.md`, and the Portfolio project's `deploymentUrl` in `portfolioContent.json`) and point them at `https://anmolk.dev`.
6. Install the 3D dependencies from §3. Don't use them yet.
7. Add the CI workflow (§5).

**Tests**

- *Characterisation e2e* (`tests/e2e/baseline.spec.js`, run on CRA, then on Vite):
  - The page loads with no console errors and lands on `#home` (the initial scroll-to-home still works).
  - All 6 sections exist, in reverse narrative order in the DOM (derive the expected order from `SECTION_ORDER`).
  - Clicking each `AltitudeGauge` stop scrolls to that section and moves `aria-current`.
  - The skip link moves focus to `#main-content`.
  - Contact form: submitting it empty shows validation errors. With EmailJS mocked via `page.route('**/api.emailjs.com/**')`, a valid submit shows the success state. Never send a real email from tests.
  - Every `href`/`src` pointing at `/assets/...` (resume PDF, certificate PDFs, images) returns 200.
  - No horizontal overflow at 1280×800 and 390×844 (`scrollWidth <= innerWidth`).
  - axe: no serious or critical violations.
  - `@visual`: one screenshot per section at both sizes. These baselines must not change during Phase 0.
- *Unit* (Vitest): `usePortfolioData` getters; `getCertificateStats` with fake timers for the expiry logic.
- *Component:* render `<App />` and assert that the rendered section ids, reversed, equal `SECTION_ORDER` (guards the DOM/narrative-order rule). Contact: missing `VITE_EMAILJS_*` values show the friendly error state instead of throwing (stub `import.meta.env` with `vi.stubEnv`).

**Done when:** the Phase 0 e2e suite passes on both CRA and Vite with identical screenshots, `npm run verify` passes, CI is green on the branch (run locally with the same commands; don't push), and the contact form reads its env vars.

---

## Phase 1: Content and config model

**Goal:** all new content and journey settings live in data, not in components.

1. `src/data/portfolioContent.json`:
   - Add an `apps` section:
     ```json
     "apps": {
       "title": "Live Apps",
       "subtitle": "Side projects in orbit. Try them yourself.",
       "imageSlot": "apps",
       "privateSourceNote": "The source code is private, so the apps are here for you to try live.",
       "items": [
         {
           "id": "steadfast",
           "name": "Steadfast",
           "tagline": "A free, private journal for becoming someone you can trust.",
           "url": "https://steadfast.anmolk.dev",
           "screenshot": "/assets/images/apps/steadfast.webp",
           "status": "TODO: Live / Beta",
           "techStack": ["TODO"],
           "highlights": ["TODO: 2–3 one-line features"]
         },
         {
           "id": "hirevo",
           "name": "Hirevo",
           "tagline": "Daily job matches, tailored resumes and interview prep.",
           "description": "Finds fresh roles at your target companies every day, tailors an honest ATS-safe resume for each one, fills the application form for you to review, and helps you practise for the interview.",
           "url": "https://hirevo.anmolk.dev",
           "screenshot": "/assets/images/apps/hirevo.webp",
           "status": "TODO: Live / Beta",
           "techStack": ["TODO"],
           "highlights": ["TODO"]
         }
       ]
     }
     ```
     The taglines come from each app's own `<title>` and meta description. Leave the `TODO`s for the owner and list them in your phase summary.
   - Add a `home.highlights` array (the 3 cards: "7+ yrs / distributed systems & production AI", "Ex-AWS / now Technical Lead at e-Zest", "Agentic AI / RAG · Azure AI Foundry · LLMs") and a `home.flightPlan` intro line.
   - Add a short headline per section from the mocks: About "About Me", Experience "Professional Journey", Certificates "Pulled in by learning", Contact "Where it all begins". The owner may edit these.
   - Remove the per-section `backgroundImage` / `overlay*` fields. Sections now name an `imageSlot`, and images come from the gallery (step 3). Keep the old components working until Phase 2 replaces them (read the image through the new selector).
2. `src/journey/config.js`: one array, in narrative order, that every 3D and DOM piece reads:
   ```js
   // id must match SECTION_ORDER. scene: which 3D layer is active.
   // rocket: anchor in normalised screen space (x, y from 0..1), height as a fraction of viewport height, roll in degrees.
   export const JOURNEY = [
     { id: 'home',         label: 'EARTH',        scene: 'earth',       accent: 'blue', rocket: { x: 0.74, y: 0.62, h: 0.38, roll: 0 } },
     { id: 'about',        label: 'ABOUT',        scene: 'jwst',        accent: 'blue', imageSlot: 'about',      rocket: { x: 0.18, y: 0.42, h: 0.34, roll: 20 } },
     { id: 'experience',   label: 'EXPERIENCE',   scene: 'jwst',        accent: 'blue', imageSlot: 'experience', rocket: { x: 0.18, y: 0.44, h: 0.34, roll: 36 } },
     { id: 'projects',     label: 'PROJECTS',     scene: 'jwst',        accent: 'blue', imageSlot: 'projects',   rocket: { x: 0.18, y: 0.42, h: 0.32, roll: 15 } },
     { id: 'apps',         label: 'LIVE APPS',    scene: 'jwst',        accent: 'blue', imageSlot: 'apps',       rocket: { x: 0.18, y: 0.45, h: 0.32, roll: 25 } },
     { id: 'certificates', label: 'CERTIFICATES', scene: 'blackhole',   accent: 'gold', rocket: { x: 0.50, y: 0.30, h: 0.18, roll: -112 } },
     { id: 'contact',      label: 'SINGULARITY',  scene: 'singularity', accent: 'gold', rocket: { x: 0.18, y: 0.65, h: 0.12, roll: 48 } },
   ];
   ```
   Tune the numbers against the mocks. Add a `mobile` override per entry.
3. `src/data/jwstGallery.json`: the image registry (Phase 7 writes to it automatically). Schema:
   ```json
   {
     "updatedAt": "2026-12-07",
     "slots": { "about": "cosmic-cliffs", "experience": "hh-211", "projects": "cats-paw", "apps": "pillars-of-creation" },
     "pinned": [],
     "images": [
       {
         "id": "cosmic-cliffs",
         "title": "Cosmic Cliffs – Carina Nebula",
         "caption": "A stellar nursery: towering gas and dust sculpted by winds from massive young stars.",
         "credit": "exact credit line from the source page",
         "license": "e.g. CC BY 4.0 / public domain",
         "sourceUrl": "https://…",
         "src": "/assets/images/background/cosmic-cliffs-carina-nebula.webp",
         "srcMobile": null,
         "addedAt": "2025-01-01",
         "focal": { "x": 0.5, "y": 0.5 },
         "source": "seed"
       }
     ]
   }
   ```
   Seed it with the 6 existing images in `public/assets/images/background/`, reusing their current overlay text as the captions (shortened to one sentence). Look up each image's real credit line and source URL on esawebb.org, webbtelescope.org or science.nasa.gov and fill them in; if you can't confirm one, leave a `TODO` and tell the owner. NGC 4254 and the Ring Nebula start in the pool without a slot (‹ › still reaches them).
4. Update `SECTION_ORDER` to include `'apps'` (the section itself arrives in Phase 2; `useActiveSection` already skips ids that aren't in the DOM, so verify that). Add `src/journey/selectors.js` with pure functions `getStop(id)`, `getSlotImage(slot)`, `getGalleryIndex(imageId)`, `progressToStop(p)` and `stopRange(id)`.

**Tests**

- *Unit* (`selectors.test.js`, write first): every function, including edge cases: `p` below 0 and above 1 clamp; exact boundaries between stops belong to the later stop; unknown ids return `undefined` instead of throwing; `stopRange` ranges are contiguous, non-overlapping and cover 0..1.
- *Data integrity* (`src/data/data-integrity.test.js`), the long-lived guard that Phase 7's robot also relies on:
  - `JOURNEY.map(s => s.id)` deep-equals `SECTION_ORDER`.
  - Every `imageSlot` in `JOURNEY` and in `portfolioContent.json` exists in `gallery.slots`; every slot points at an existing image id; image ids are unique; `pinned` ids exist.
  - Every image `src`/`srcMobile` file exists under `public/` (Node `fs`).
  - Every image has a non-empty `credit` and an `https://` `sourceUrl`. While seed credits are unconfirmed, report `TODO` credits as a **test warning list** printed in the summary rather than a failure; Phase 9 turns this into a hard failure.
  - Rocket anchors: `x`, `y` in 0..1; `h ≤ 0.40` desktop and `≤ 0.24` mobile.
  - Every app has an `https://*.anmolk.dev` `url` and a unique `id`.
- *Regression:* the Phase 0 e2e and visual suites pass with **no baseline changes** (the UI is unchanged in this phase).

**Done when:** the data is in place, the new tests pass, and the visuals are byte-for-byte the same as Phase 0.

---

## Phase 2: DOM redesign (no 3D yet)

**Goal:** the site matches the mocks using static backgrounds. This version is also the permanent **fallback** for reduced motion and no-WebGL visitors, so finish it properly.

1. Each section gets the new layout (§2): full-viewport height (`min-height: 100svh`), the content panel on the content side, and the gradient scrim. As a static backdrop, each section shows its gallery image (`<img>` with `object-fit: cover`, `loading="lazy"` except the first screen, `decoding="async"`). Earth, Certificates and Contact use CSS gradients that copy the mock (dusk sky, black hole, Singularity rays).
2. **Home** is two screens tall. The lower screen is the launch pad (name, highlights, buttons, and a static SVG rocket on the right). The upper screen is lift-off: a telemetry card and the **Flight plan** list (stop number, section name, image name), generated from `JOURNEY` + the gallery.
3. **New `src/sections/Apps/Apps.jsx`**, with `id="apps"`: a heading, a subtitle, and one `AppCard` per item. Each card has a screenshot (16:10, rounded, lazy-loaded, with a styled placeholder if the file doesn't exist yet), name, status badge, tagline, highlights, tech chips and a primary **"Launch app ↗"** button (`<a href target="_blank" rel="noopener noreferrer">`, with an accessible name that includes the app name). Show `privateSourceNote`.
   - Screenshots: add `scripts/capture-app-screenshots.mjs` (Playwright, 1280×800, waits for network idle, saves WebP via `sharp` to `public/assets/images/apps/`). **Ask the owner before running it the first time**; they may prefer to supply their own screenshots.
4. **Certificates**: list the 5 certificates, with the Applied Generative AI Specialization as the large highlighted card. Keep the existing PDF and view features from `CertificationCard`.
5. **Contact**: the heading "Where it all begins", 4 quick links (Email, Resume, LinkedIn, GitHub), the existing EmailJS form in a 2-column layout, and a "Relaunch from Earth ↺" link that scrolls back to `home`.
6. New components: `MissionRail` (replaces `AltitudeGauge`; keep the click-to-jump behaviour, keyboard focus and `aria-current="step"`), `NowPassingCard` (replaces `ImageInfoOverlay`), `TelemetryHud`, `AppCard`. Extract the mobile/desktop scroll-to-section helper from `AltitudeGauge` into `src/utils/scrollToSection.js` so `MissionRail` and "Relaunch" share it. Delete the old components and any CSS only they used once nothing imports them.
7. Make sure the initial scroll-to-home in `App.jsx` still lands on the launch pad.

**Tests**

- *Unit:* `scrollToSection` (calls `scrollTo` with the right target on desktop and mobile, honours reduced motion with `behavior: 'auto'`); `flightPlan(JOURNEY, gallery)` builder; `isTodo(value)` helper.
- *Component* (RTL):
  - `MissionRail`: renders 7 stops in narrative order with the labels from `JOURNEY`; the active stop has `aria-current="step"`; earlier stops are marked done; click, Enter and Space call `scrollToSection` with the id; it's a `<nav aria-label="Journey">`; accent switches to gold for `certificates` and `contact`.
  - `NowPassingCard`: shows `JWST 02 / 06`-style numbering; always renders the credit; the title links to `sourceUrl` with `rel="noopener noreferrer"`; ‹ › step and wrap around; both buttons have accessible names.
  - `AppCard`: link `target="_blank"` and `rel="noopener noreferrer"`; accessible name "Launch Steadfast"; **no `TODO` text is rendered** when status/techStack/highlights are TODO; the screenshot placeholder appears when the image errors.
  - `Apps`: renders one card per JSON item, plus the private-source note.
  - `TelemetryHud`: `aria-hidden="true"`.
  - Certificates: the specialization card is first and highlighted; the PDF view action still works.
  - Contact: "Relaunch from Earth" calls `scrollToSection('home')`.
- *e2e* (extend; the gauge tests become rail tests, as §5 rule 2 allows):
  - The rail reaches all 7 sections, `aria-current` follows the scroll, and the mobile top bar shows the current stop name.
  - Keyboard: tabbing from the skip link reaches every link and button in every section, and focus is always visible (assert a non-`none` outline or box-shadow on `:focus-visible`).
  - "Launch app" links have the correct `href` (don't open the external site in CI).
  - No overflow at 1280×800, 1024×768, 768×1024 and 390×844.
  - axe: no serious or critical violations, including colour contrast on top of the real images.
  - Initial load lands on the launch pad.
  - All previous form, asset and console checks still pass.
- *Visual:* new baselines for every section at both sizes, compared side by side with the mock frames. Commit them with the list of changed baselines.

**Done when:** the visual baselines roughly match the mocks, the full gate passes, and a local Lighthouse run gives accessibility ≥ 95.

---

## Phase 3: 3D foundation

**Goal:** a fixed WebGL canvas, driven by scroll, with stars and JWST image layers behind the Phase 2 DOM.

1. `src/three/JourneyCanvas.jsx`: lazy-loaded with `React.lazy` + `Suspense` and mounted only after first paint (`requestIdleCallback` or a short timeout), so it doesn't block LCP. Wrap it in an error boundary that sets `data-webgl="off"` and renders nothing on failure. Settings:
   - `dpr={[1, 1.75]}`, `gl={{ antialias: false, powerPreference: 'high-performance' }}`.
   - `frameloop` stays `"always"` while the visitor scrolls or the scene animates, and switches to `"demand"` when idle.
   - Stop rendering when `document.hidden` is true.
2. `src/three/hooks/useJourneyProgress.js`: reads the shared scroll singleton and turns it into journey progress, where `p = 0` at the bottom (Earth) and `p = 1` at the top (Singularity). Remember that scrolling up means moving forward. Per stop, compute `stopProgress` (0..1 within that section) from the measured `offsetTop` / `offsetHeight` of each section; recompute on resize and when fonts load. Smooth the value with damping (`THREE.MathUtils.damp`) so the motion feels inertial. The maths lives in `src/three/lib/progress.js` (pure).
3. `src/three/quality/useQualityTier.js`: picks `high | medium | low` from drei's `PerformanceMonitor`, `navigator.hardwareConcurrency`, a mobile width check and `deviceMemory`. The decision itself is a pure `pickTier(signals)` in `src/three/lib/quality.js`. Low means no postprocessing, half the particles, and a black-hole shader at half resolution.
4. `src/three/scenes/Starfield.jsx`: 3 `Points` layers at different depths for parallax. Density goes up with progress (few stars at Earth, dense in deep space).
5. `src/three/scenes/JwstBackdrop.jsx`: one large textured plane far behind the rocket. It loads the current stop's slot image (texture size ≤ 2048, `SRGBColorSpace`) and cross-fades to the next stop's image over the last ~25% of each section, with a slight dolly so the image keeps drifting. It also preloads the next texture and disposes textures more than one stop away. While the 3D backdrop is visible, hide the DOM `<img>` backdrops (add `data-webgl="on"` to `<html>` and toggle visibility in CSS).
6. `src/three/scenes/SceneDirector.jsx`: reads `JOURNEY` + progress and sets the opacity/visibility of each scene layer (`earth`, `jwst`, `blackhole`, `singularity`), so only neighbouring layers are mounted. The choice is a pure `activeLayers(p)`.
7. Add the `?p=` and `?freeze` test hooks (§5), and `scripts/check-bundle-size.mjs` + `npm run test:size`.

**Tests**

- *Unit* (write first):
  - `progress.js`: page scroll → `p` is inverted correctly (bottom = 0, top = 1); `stopProgress` from a fake layout of section rects; values clamp; the footer is excluded (the same pitfall the last gauge fix hit); damping converges and never overshoots.
  - `pickTier`: table-driven (cores × memory × width × fps signal → tier), including missing `deviceMemory` (Safari) and very slow fps forcing `low`.
  - `activeLayers(p)`: returns only the current and adjacent layers; at each stop boundary both neighbours are present.
  - Cross-fade weight: 0 before the last 25% of a stop, rises monotonically to 1 at the boundary.
- *Component:* `JourneyCanvas` is not mounted with reduced motion (stub `matchMedia`) or when `getContext('webgl2')` returns null, and sets `data-webgl="off"`; the error boundary catches a throwing child and sets `data-webgl="off"`.
- *Scene graph* (`@react-three/test-renderer`): `Starfield` creates 3 `Points` layers; `JwstBackdrop` disposes its textures on unmount.
- *e2e:*
  - With WebGL: a single `<canvas>` with `aria-hidden="true"` and `pointer-events: none`; `<html data-webgl="on">`; DOM backdrops hidden; no console errors (shader compile errors from three count as errors).
  - With `--disable-webgl` (a separate Playwright project): `data-webgl="off"`, DOM backdrops visible, and every Phase 2 test still passes.
  - With reduced motion emulated: no canvas at all.
  - Clicks and focus still reach DOM elements above the canvas.
- *Budgets:* `test:size`: the main entry chunk grows by < 20 KB gzip over the Phase 0 baseline, and three.js lives in a lazy chunk.
- *Visual:* WebGL frames at `?freeze&p=` for each JWST stop.

**Done when:** scrolling cross-fades the JWST images in 3D behind readable text, the DOM still works if the canvas fails to load, and the gate passes.

---

## Phase 4: Rocket AK-01

**Goal:** the procedural rocket, with the owner's photo in the porthole, positioned per stop.

Build it in `src/three/rocket/`:

1. `rocketProfile.js`: the hull silhouette as `Vector2` points, taken from the mock's SVG path (viewBox 200×470, centre x = 100). Nose tip at y = 0, widest point at y ≈ 180 (radius 52), straight body to y ≈ 410, engine below. Scale the model to 1 unit = full rocket height.
2. `Rocket.jsx`, built from these parts:
   - **Hull:** `LatheGeometry`. Use `MeshStandardMaterial` in brushed white (`#F4F7FC`) with a soft metalness/roughness of about 0.35. Add faint panel lines as a small generated normal or roughness texture.
   - **Nose cone:** a separate lathe in orange `#E8935A`, with a thin darker ring where it meets the hull.
   - **Mission band:** a slightly larger cylinder ring in `#1A5FB0`, carrying the callsign "AK-01" (a `CanvasTexture` or drei `Text` wrapped onto it).
   - **Porthole:** a torus rim (`#C8D3E6`) around a `CircleGeometry` showing `/assets/images/profile-image.webp` (`MeshBasicMaterial`, `toneMapped: false`, slightly brightened as if lit by the cockpit). In front of it, a glass disc (transparent `MeshPhysicalMaterial` with clearcoat) whose reflection shifts as the rocket rotates. The photo must face the camera at the launch pad and lift-off stops.
   - **Fins:** 3 or 4 swept fins made with `ExtrudeGeometry` from a 2D shape, with a gradient from `#14427C` to `#4DA6FF` (vertex colours).
   - **Engine:** a lathe bell (`#556079`) with an emissive inner rim.
3. `Flame.jsx`: an additive-blended cone with a noise-scrolling shader, plus a small `Points` particle trail. It has 3 states that blend between each other:
   - **Idle:** short, warm, flickering.
   - **Lift-off:** long, white-orange, bright bloom.
   - **Deep space:** a thinner blue `#4D8BFF` plume.

   The state comes from the journey (`home`: idle → lift-off as stopProgress rises; jwst stops: deep space; blackhole: stretched toward the disk). The blend is a pure `flameState(stopId, stopProgress)`.
4. Placement: each frame, map `JOURNEY[stop].rocket` (`x`, `y`, `h`, `roll`) from screen space into world space for the current camera (unproject at a fixed depth), and interpolate between the current and next stop by `stopProgress`. Add a gentle idle bob and yaw (frozen by `?freeze`). On high tier, the mouse adds a small parallax tilt. The maths lives in `src/three/lib/placement.js` (pure).
5. **Size guard:** in `JOURNEY`, cap `h` at 0.40 (desktop) and 0.24 (mobile), and never let the rocket's screen box overlap the content panel. Add a dev-only debug overlay (`?debug`) that draws both boxes.
6. On high tier, add a light `Bloom` (postprocessing) for the flame and engine glow.

**Tests**

- *Unit:*
  - `rocketProfile`: y is monotonic from the nose tip; the maximum radius is 52/200 of the width at y ≈ 180 (normalised); the tip radius is 0; the profile normalises to height 1.
  - `placement`: screen → world → screen round-trips within 1px for a fixed camera; interpolation at `stopProgress` 0 and 1 equals the two anchors exactly; roll interpolates the short way round.
  - **"The rocket never covers text"** (the key regression test for rule 3): for every `JOURNEY` stop × viewport (1280×800, 1440×900, 1024×768, 768×1024, 390×844) and for interpolated positions between stops, the rocket's screen box from `rocketScreenBox(stop, viewport)` doesn't intersect the content panel box from the layout spec, and its area stays ≤ 40% of the viewport.
  - `flameState`: idle at `home` start, lift-off at `home` end, deep space at jwst stops; blends are continuous (no jumps between consecutive inputs).
- *Scene graph:* `Rocket` contains hull, nose, band, porthole (rim, photo, glass), N fins and engine; the photo texture loads from the profile image path; all hand-made geometries and materials are disposed on unmount.
- *e2e:* the `?debug` overlay's boxes don't overlap at each stop (read the boxes from `data-` attributes on the overlay); no console errors; a short fps sample (`requestAnimationFrame` over 3 s at `p` for a JWST stop) is logged in the report (soft check, since CI hardware varies).
- *Visual:* `?freeze&p=0` (launch pad, photo clearly visible in the porthole), plus each stop at both sizes.

**Done when:** the rocket looks like the design sheet (canvas artboard "Rocket AK-01 design sheet"), the photo is clearly visible in the porthole on the launch pad, the rocket moves smoothly between the anchors without covering any text, it holds 60 fps on a mid-range laptop, and the gate passes.

---

## Phase 5: Launch pad and lift-off

**Goal:** the opening sequence.

1. `scenes/EarthScene.jsx`:
   - A sky dome with a vertical gradient shader (horizon `#F0A36B` → `#B5607A` → `#3B3F6B` → `#121D36` → `#060B16`). Its stops shift toward black as progress rises.
   - A curved dark ground with a few warm city-light points.
   - A lattice launch tower (instanced thin boxes) with a service arm.
   - A pad, two searchlight cones (additive), and a soft cryo-fog particle cloud at the base.
2. Lift-off timeline, scrubbed by `stopProgress` within `home`, running from 0.5 to 1.0 (the upper screen of Home):
   - Ignition flash.
   - Flame goes from idle to lift-off.
   - A smoke plume billows out (instanced soft sprites growing and fading).
   - Camera shake (high tier only, and off for reduced motion).
   - The tower arm swings away, then the ground and tower fall below the frame as the camera follows the rocket up.
   - Speed streaks appear and the sky darkens to space.

   Express the timeline as a pure function `liftoff(stopProgress) → { flash, flame, smoke, shake, armAngle, groundOffset, skyMix, streaks }` (GSAP's scrubbed timeline may drive it, but the values must come from progress alone). Because it depends only on progress, scrolling back down plays it in reverse and the rocket lands again.
3. `TelemetryHud` (DOM) shows T+ time, altitude and velocity, derived from progress by a pure `telemetry(p)`. They're decorative but monotonic, and need `aria-hidden="true"`.

**Tests**

- *Unit:*
  - `liftoff`: everything is at rest for `stopProgress < 0.5`; the arm angle and ground offset are monotonic over 0.5..1; `shake` is 0 when `reducedMotion` or the tier isn't high; the same input always gives the same output (reversibility).
  - `telemetry`: starts at `T+00:00`, altitude 0; non-decreasing in `p`; formatted strings have a fixed width (no layout jitter).
  - Sky gradient mix: 0 at the pad, 1 at the end of `home`.
- *Scene graph:* the tower uses one `InstancedMesh`; the smoke system and the tower are unmounted after `home` is passed (via `activeLayers`).
- *e2e:* scroll from the pad to `about` and back to the pad; no console errors; the rail returns to EARTH; the HUD values go up then back to zero. With reduced motion, the static Phase 2 launch pad renders and there's no canvas.
- *Visual:* `?freeze` at `home` stopProgress 0, 0.6, 0.8 and 1.0.

**Done when:** scrolling up from the launch pad gives a convincing take-off in about 1.5 screens of scroll, scrolling back reverses it cleanly, the reduced-motion visitor sees the static Phase 2 version, and the gate passes.

---

## Phase 6: Black hole and Singularity

**Goal:** the climax and the ending.

1. `scenes/BlackHole.jsx` + `shaders/blackHole.frag` (imported with `?raw`): a full-screen quad shader. Parameters are `uTime`, `uProgress` (0..1 inside `certificates`), `uCenter` (screen space, left-centre on desktop and top on mobile) and `uRadius`. Layers:
   - Black **shadow** disk.
   - **Photon ring:** thin, bright, warm white, just outside the shadow.
   - **Lensed halo:** the far side of the disk, bent over the top and under the bottom of the shadow (a ring with a soft falloff).
   - **Front accretion disk:** a flattened ellipse band crossing in front of the shadow, with turbulent noise, slow rotation and a slight Doppler brightening on one side.
   - Background stars distorted radially near the shadow.

   As `uProgress` rises, the camera pushes toward the black hole, the radius grows and the disk fills the frame. The rocket is pulled toward the shadow, stretched slightly along its motion and dims. The palette (gold `#FFCF8A`, `#FF8A3D`, white core) must match the mock. The uniform values come from a pure `blackHoleUniforms(stopProgress, viewport, tier)`.
2. Mark it in the UI as **rendered live, not a JWST image** (the caption card for this section says so, as in the mock).
3. `scenes/Singularity.jsx`: when `certificates` hands over to `contact`, the black hole fills the screen, then a quick **white flash** (≈300 ms, skipped for reduced motion) reveals the Singularity: a single bright point with radial light streaks (a conic repeating pattern masked by radial falloff, rotating slowly), warm to violet. The rocket shrinks into the light. The contact form fades in after the flash, and stays fully interactive even if the flash hasn't played.
4. "Relaunch from Earth": a smooth scroll back to `home` (the shared `scrollToSection` helper). The journey plays backwards at speed.

**Tests**

- *Unit:* `blackHoleUniforms`: the radius grows monotonically with progress; the centre is left-centre on desktop and top on mobile; half resolution on the low tier. Singularity flash timing: the flash is shown only once per forward entry, and never with reduced motion.
- *Component:* the certificates caption card says "Rendered live — not a JWST image"; with reduced motion, no flash element is ever rendered.
- *e2e:*
  - The black hole and Singularity shaders compile with no console errors (Chromium and WebKit; Safari is the usual WebGL troublemaker).
  - Contact form at the end of the journey: fill in, submit with EmailJS mocked, see the success state; the form works while the transition is mid-way (pin `?p=` inside the hand-over).
  - "Relaunch from Earth" returns to `home` and the rail shows EARTH.
  - Focus never lands on anything hidden behind the canvas.
  - fps sample logged for the black hole at high and low tier (soft check).
- *Visual:* `?freeze` at certificates stopProgress 0.2 / 0.6 / 0.95 and contact after the flash, at both sizes; compare with the mock frames.

**Done when:** the black hole reads clearly as Interstellar-style (shadow, front band, lensed ring), it holds 50+ fps on high tier and 30+ fps on low tier, the contact form is fully usable during and after the transition, and the gate passes.

---

## Phase 7: Monthly JWST image update

> **Later change:** the gallery now covers Webb, Hubble and Roman. The robot lives in `scripts/gallery/`, the data in `src/data/spaceGallery.json` and the workflow in `.github/workflows/space-images.yml`. See README "New space images" and the "After launch" section of `docs/product-review.md`.

**Goal:** every month the site picks up the newest suitable JWST image, without the owner doing anything except approving a PR.

### Source

- **Primary:** ESA/Webb **Picture of the Month**, published monthly. Feed: `https://esawebb.org/images/potm/feed/`. Archive: `https://esawebb.org/images/potm/`. (A FeedBurner mirror exists but was stale in mid-2026, so don't use it.)
- **Licence:** ESA/Webb images can be used without permission or charge, **provided the credit line shown under each image is reproduced unaltered and readable** (believed to be CC BY 4.0; confirm on https://esawebb.org/copyright). Logos are excluded, and use must not imply endorsement. NASA/STScI images (webbtelescope.org) are generally public domain, but credit them anyway.
- **Before writing the parser,** fetch the live feed and one image detail page, save them as fixtures under `scripts/jwst/__fixtures__/`, and write the parser against those. Don't guess the HTML structure or the image-URL pattern.

### Pipeline

Split the code so the logic is testable without the network or the filesystem:

- `scripts/jwst/lib/parseFeed.mjs`, `parseDetailPage.mjs`, `filter.mjs` (suitability + scoring), `caption.mjs`, `rotate.mjs`: pure functions.
- `scripts/jwst/lib/io.mjs`: fetch, download, `sharp` processing, file writes. The only module that touches the outside world.
- `scripts/jwst/update-gallery.mjs`: the thin CLI that wires them together. Flags: `--dry-run` (writes nothing), `--gallery <path>` and `--out <dir>` (so tests can point it at a temp dir).

Steps (Node 22, ESM; dependencies: `fast-xml-parser`, `sharp` (already a devDependency), built-in `fetch`):

1. Read `src/data/jwstGallery.json`.
2. Fetch the POTM feed and parse the items: id (e.g. `potm2605a`), title, link, pubDate, description.
3. For each item newer than the newest `source: "potm"` image already in the gallery, fetch its detail page and pull out the **credit line** (verbatim), the largest JPEG/PNG download URL, and the pixel size.
4. **Suitability filter.** Reject if:
   - the width is under 1920px;
   - the aspect ratio is outside 1.2–2.4 (landscape, so it suits a desktop backdrop), unless the focal crop still fits;
   - the title or id marks it as an annotated, compass, scale-bar or comparison variant;
   - the mean luminance (computed with `sharp().stats()`) is above about 0.35, because text must stay readable on top of it.

   Among the images that pass, prefer the one with the highest colourfulness score. If nothing passes, exit 0 and leave the gallery unchanged. If the feed or a page can't be fetched or parsed, exit 1 with a clear message so the workflow run fails visibly (it would otherwise silently stop updating).
5. Download the image and generate `public/assets/images/jwst/<id>-1920.webp` (quality ~78) and `<id>-960.webp` for mobile.
6. Write the gallery entry:
   - `caption`: the first sentence of the description, trimmed to ≤ 200 characters at a word boundary, with HTML tags and entities stripped.
   - `credit` verbatim, `sourceUrl`, `license`, `addedAt`, `source: "potm"`.
   - `focal`: defaults to the centre; optionally use `sharp`'s attention strategy to find the salient point.
7. **Rotation:** put the new image into the slot whose current image is **oldest and not pinned** (slots: about, experience, projects, apps). Keep at most 12 images. When pruning older ones, delete their files too. Never remove a pinned image or one that currently fills a slot.
8. Update `updatedAt`. Print a summary (chosen image, replaced slot, rejected candidates and why) for the PR body.

Add `npm run jwst:update` and `npm run jwst:dry`.

### Scheduling: `.github/workflows/jwst-monthly.yml`

- Triggers:
  - `schedule: cron "0 9 * * 1"`: weekly, because the POTM publish day varies, and it's a no-op when there's nothing new.
  - `workflow_dispatch`, for manual runs.
- Steps: checkout → Node 22 → `npm ci` → `npm run jwst:update` → `npm test -- src/data/data-integrity.test.js` (never open a PR with a broken gallery) → if anything changed, open a PR with `peter-evans/create-pull-request`, with the title `JWST: <image title> → <slot>`, the script summary as the body, and a link to the image's source page.
- `permissions: contents: write, pull-requests: write`. The owner must enable *Settings → Actions → "Allow GitHub Actions to create and approve pull requests"*. Tell them.
- **Don't auto-merge.** The owner looks at the image, and merging to `main` triggers the Netlify deploy (and the CI workflow from Phase 0 runs on the PR).

### In the UI

- `NowPassingCard` always shows the credit line (small, muted, but ≥ 4.5:1 contrast) and links the title to `sourceUrl`.
- The ‹ › buttons step through all gallery images for that section's card. The 3D backdrop follows if WebGL is on.
- The Flight plan list in Home reads its image names from the gallery, so it stays correct automatically.

**Tests** (Vitest, against the saved fixtures; no network in tests)

- `parseFeed`: extracts id, title, link, pubDate and description from the fixture; tolerates a missing description; ignores non-image items.
- `parseDetailPage`: the credit line matches the fixture **exactly** (verbatim); picks the largest download; reads the pixel size.
- `filter`: one table-driven case per rejection rule (small, portrait, too wide, annotated/compass/scale-bar/comparison titles, too bright) and one passing case; colourfulness ranking picks the expected image.
- `caption`: strips tags and entities; cuts at a word boundary ≤ 200 characters; keeps a short sentence intact.
- `rotate`: replaces the oldest unpinned slot; never touches pinned images; prunes to 12 and returns the list of files to delete; never prunes an image that fills a slot; a gallery where every slot is pinned leaves the slots alone and still adds the image to the pool.
- CLI integration (temp dir, `fetch` mocked to serve the fixtures, a small generated test image instead of a real download): `--dry-run` writes nothing; a real run writes both WebP sizes and a valid gallery; **running it twice is a no-op the second time** (idempotent); a fetch failure exits 1; "nothing suitable" exits 0 with the gallery unchanged; the resulting gallery passes the Phase 1 data-integrity test.
- UI regression: the e2e suite still passes with a gallery that has 12 images and a new slot assignment (a test fixture gallery).

**Done when:** `npm run jwst:dry` against the live feed prints a sensible pick, the tests pass, and the owner has been told how to run the workflow manually once the branch is pushed (a `workflow_dispatch` run needs the workflow on GitHub, so that check happens after the owner approves pushing in Phase 9).

---

## Phase 8: Performance, accessibility, SEO, QA

1. **Reduced motion:** with `prefers-reduced-motion: reduce`, don't mount the canvas at all. Show the Phase 2 static version (no flash, no shake, no smooth-scroll tweens).
2. **No WebGL** or a lost context: catch it, set `data-webgl="off"`, and fall back to the static version. Log once and don't keep retrying.
3. **Budgets:**
   - Lighthouse mobile: Performance ≥ 85, Accessibility ≥ 95, SEO 100.
   - LCP < 2.5s (the hero text is in the DOM, and the canvas loads after).
   - three.js chunk < 250 KB gzip.
   - Textures ≤ 2048px. Dispose textures that are out of range.
4. **Pause rendering** when the tab is hidden or the canvas is fully covered.
5. **Mobile:** test at 390×844 and 768×1024. The rocket stays top-centre and small, black-hole quality drops, and there's no hover-dependent behaviour.
6. **Accessibility:**
   - Canvas `aria-hidden="true"`.
   - Every section has a heading, with one `h1` on the page and a logical heading order.
   - The rail is a `<nav aria-label="Journey">` with `aria-current`.
   - Caption buttons have labels.
   - Focus never lands behind the canvas.
   - Skip link (already present) still works.
7. **SEO:** keep the existing meta tags and Phase 6 SEO work, and update `sitemap.xml` and canonical URLs to anmolk.dev. Add OG image and description for the new journey.
8. Update `README.md` (new features, the monthly image workflow, how to pin an image, how to add an app, how to run the tests and update screenshot baselines) and `DEPLOYMENT.md` (Vite, `netlify.toml`, Node 22, env var names).

**Tests**

- Lighthouse CI: add `@lhci/cli` and `lighthouserc.json` with the budgets above as assertions, run against `vite preview` with mobile emulation (`npm run test:lighthouse`). Run it locally as part of this phase's gate; it's too noisy for every CI run.
- `test:size` asserts the three.js chunk is < 250 KB gzip.
- e2e, consolidated into `tests/e2e/` (`baseline`, `navigation`, `fallbacks`, `contact`, `apps`, `visual`, `a11y`), run on Chromium, WebKit and Firefox:
  - The page loads with no console errors.
  - Each section is reachable via the rail.
  - Reduced-motion emulation renders the fallback with no canvas.
  - WebGL disabled renders the fallback.
  - A simulated context loss (`WEBGL_lose_context`) switches to the fallback without a reload and logs exactly one warning.
  - Hidden tab: no frames are rendered while `document.hidden` (count `useFrame` calls through a test hook).
  - The contact form validates and submits (mocked).
  - axe on every section in both the WebGL and fallback modes.
  - SEO: one `h1`, canonical is `https://anmolk.dev/`, OG tags present, `sitemap.xml` lists anmolk.dev.
  - Screenshots per section at both sizes.

**Done when:** every budget passes, all three browsers pass, and the gate passes.

---

## Phase 9: Product review and fixes (after all build phases)

**Goal:** before anything leaves the machine, review the finished site as a product, not just as code, and fix what's wrong.

The repo's history shows why this matters: the last review pass, done by a different model from the implementer, found three blocking navigation bugs that the build phases had missed. **Recommended:** the owner switches this chat to Opus for steps 1–4 (the review), then back to Sonnet for step 5 (the fixes), or the reviewing model does both.

1. **Freeze features.** Run the full gate, the visual suite and Lighthouse, and record the results at the top of `docs/product-review.md`.
2. **Walk the product as real visitors** (Playwright headed, or screenshots at each stop), on desktop 1440×900 and mobile 390×844, in Chromium and WebKit:
   - **Recruiter on a phone, 60 seconds:** can they find the current role, years of experience, the resume, and how to get in touch, without having to "play" the journey?
   - **Engineering manager on a laptop:** do the experience, projects and live apps read clearly, and does the 3D feel like an asset rather than a distraction?
   - **Keyboard-only, screen-reader and reduced-motion visitor:** is everything reachable, announced sensibly and calm?
   - **Slow device:** throttle CPU ×4 in DevTools. Does the quality tier drop and the site stay smooth?
3. **Check against the brief:**
   - Every phase's "Done when" list.
   - The mock frames, side by side with the screenshots.
   - Rule 3: measure the rocket's share of the screen at each stop (≤ 40%), and confirm it never covers text.
   - Content accuracy: every role, date, metric and certificate on screen matches `portfolioContent.json` and the resume PDF. No `TODO` is visible anywhere. Every gallery image has a confirmed credit (turn the Phase 1 warning list into a hard test failure now; if seed credits are still unconfirmed, list them for the owner instead of guessing).
   - Links: crawl every `href` on the page and check it resolves (external links with a HEAD request; report but don't fail on rate limits).
   - Copy: spelling, tone, consistent capitalisation of section names.
4. **Code review:**
   - Run the `code-review` skill against `main` (standards: §4 of this plan; spec: this plan).
   - Run the `simplify` skill on the changed code.
   - Run the `security-review` skill. In particular: no secrets in `dist/` (only the EmailJS *public* key belongs there), external links use `rel="noopener noreferrer"`, the JWST workflow has least-privilege permissions and pins its actions to a version, and the image script doesn't write outside `public/assets/images/jwst/`.
   - `npx depcheck` for unused dependencies; search for leftover `console.log`, dead code, unused CSS and stale `TODO`s.
   - Include the items collected under "Noticed during build" (§4 rule 8).
5. **Write findings and fix them.** `docs/product-review.md` gets one entry per finding: severity (**blocker / major / minor / nit**), where, how to reproduce, and the fix. Then:
   - Fix every blocker and major. Fix minors that are cheap. List the rest for the owner.
   - Each fix gets a regression test that fails before the fix (§5 rule 6), unless it's purely visual, in which case update the baseline and say so.
   - Re-run the full gate, visual suite and Lighthouse, and record the "after" results in the review doc.
6. **Final commit:** `Phase 9: product review fixes`, with a body summarising the findings and fixes. Then report to the owner: the review doc, the test results, the owner actions, and a request for permission to push the branch and open a PR. **Don't push without that permission.**

**Done when:** no blocker or major findings remain open, every test and budget passes, and the owner has the review doc and the owner-actions list.

---

## Owner actions (collect these and report them; don't do them yourself)

1. Install Node 22 if the agent can't (Phase 0).
2. Rename the EmailJS variables (`REACT_APP_*` → `VITE_*`) in the Netlify dashboard **and** in the local `.env`, after Phase 0.
3. Fill in the `TODO`s for Steadfast and Hirevo (status, tech stack, highlights) and approve or supply the screenshots (Phase 2 asks before capturing them).
4. Confirm any JWST credit lines the agent couldn't verify (Phase 1, re-checked in Phase 9).
5. Enable "Allow GitHub Actions to create and approve pull requests" in the repo settings.
6. Review the copy written for the mocks ("Pulled in by learning", "Where it all begins", etc.).
7. Read `docs/product-review.md` and approve pushing the branch and opening the PR.
8. After the PR is merged: run the JWST workflow once manually (`workflow_dispatch`) and review and merge the monthly JWST PRs from then on.

## File map (new or changed)

```
index.html                                   (moved from public/, Vite entry)
netlify.toml, .nvmrc                         (new)
vite.config.js, eslint.config.js             (new)
playwright.config.js, lighthouserc.json      (new)
docs/threejs-journey-plan.md                 (this file)
docs/product-review.md                       (Phase 9; "Noticed during build" notes from earlier phases)
src/setupTests.js                            (new, Vitest + jsdom stubs)
src/journey/config.js, selectors.js          (new + tests)
src/data/portfolioContent.json               (apps, highlights, headlines, imageSlot)
src/data/jwstGallery.json                    (new, written by the monthly script)
src/data/data-integrity.test.js              (new)
src/hooks/useActiveSection.js                (SECTION_ORDER + 'apps')
src/utils/scrollToSection.js                 (extracted from AltitudeGauge)
src/sections/Apps/Apps.jsx                   (new)
src/sections/*/                              (restyled per the mocks)
src/components/MissionRail/                  (replaces AltitudeGauge)
src/components/NowPassingCard/               (replaces ImageInfoOverlay)
src/components/TelemetryHud/, AppCard/       (new)
src/three/JourneyCanvas.jsx                  (new, lazy-loaded)
src/three/lib/{progress,quality,placement,liftoff,telemetry,uniforms}.js (pure, tested)
src/three/hooks/useJourneyProgress.js
src/three/quality/useQualityTier.js
src/three/rocket/{rocketProfile.js,Rocket.jsx,Flame.jsx}
src/three/scenes/{SceneDirector,EarthScene,Starfield,JwstBackdrop,BlackHole,Singularity}.jsx
src/three/shaders/{blackHole,singularity,sky,flame}.(frag|vert)
scripts/jwst/update-gallery.mjs, lib/, __fixtures__/ (+ tests)
scripts/capture-app-screenshots.mjs
scripts/check-bundle-size.mjs
.github/workflows/ci.yml, jwst-monthly.yml
public/assets/images/jwst/, public/assets/images/apps/
tests/e2e/                                   (baseline, navigation, fallbacks, contact, apps, a11y, visual)
```
