import { JOURNEY } from '../../src/journey/config.js';
import { stopRange } from '../../src/journey/ranges.js';
import { test, expect, SECTIONS, VIEWPORTS, gotoHome, jumpTo } from './fixtures.js';

/**
 * One screenshot per screen of the journey. Home is two screens, so it is
 * captured as the launch pad (where the visitor lands) and lift-off.
 */
const SHOTS = ['launch-pad', 'liftoff', ...SECTIONS.filter((id) => id !== 'home')];

test.describe('visual @visual', () => {
  // The DOM frames are the static journey, so they are shot without WebGL:
  // the same baselines as Phase 2 prove the fallback is unchanged. One
  // engine is enough; behaviour is still checked in all three browsers.
  test.beforeEach(() =>
    test.skip(test.info().project.name !== 'chromium-no-webgl', 'DOM baselines use the no-WebGL project')
  );

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`journey at ${name}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize(viewport);
      await gotoHome(page);
      for (const id of SHOTS) {
        await jumpTo(page, id);
        await page.waitForFunction(() => [...document.images].filter((i) => i.getBoundingClientRect().top < innerHeight && i.getBoundingClientRect().bottom > 0).every((i) => i.complete));
        await page.waitForTimeout(300);
        await expect(page).toHaveScreenshot(`${id}-${name}.png`);
      }
    });
  }
});

/**
 * WebGL frames: the canvas at a pinned, frozen progress in the middle of
 * each JWST stop (plan §5: ?freeze&p=, 2% tolerance for WebGL).
 */
test.describe('webgl @visual', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'WebGL baselines use the chromium project'));

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    for (const stop of JOURNEY.filter((s) => s.scene === 'jwst')) {
      test(`webgl frame at ${stop.id} (${name})`, async ({ page }) => {
        await page.setViewportSize(viewport);
        const [a, b] = stopRange(stop.id);
        await page.goto(`/?freeze&p=${((a + b) / 2).toFixed(4)}`);
        await page.waitForFunction(() => document.documentElement.dataset.webgl === 'on');
        await page.waitForTimeout(1500); // textures decode and upload
        await expect(page).toHaveScreenshot(`webgl-${stop.id}-${name}.png`, { maxDiffPixelRatio: 0.02 });
      });
    }
  }
});

/** The launch pad and lift-off, scrubbed: Home stop progress 0, 0.6, 0.8, 1. */
test.describe('liftoff @visual', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'WebGL baselines use the chromium project'));

  for (const sp of [0, 0.6, 0.8, 1]) {
    test(`webgl lift-off at home ${sp}`, async ({ page }) => {
      const [a, b] = stopRange('home');
      await page.goto(`/?freeze&p=${(a + (b - a) * sp).toFixed(4)}`);
      await page.waitForFunction(() => document.documentElement.dataset.webgl === 'on');
      await page.waitForTimeout(1500);
      await expect(page).toHaveScreenshot(`webgl-liftoff-${sp}.png`, { maxDiffPixelRatio: 0.02 });
    });
  }
});

/**
 * The ending: the black hole at Certificates stop progress 0.2, 0.6, 0.95
 * and the Singularity after the flash, at both sizes (compare with the
 * mock frames). ?freeze stops shader time, so frames are deterministic.
 */
test.describe('ending @visual', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'WebGL baselines use the chromium project'));

  const FRAMES = [
    ['blackhole-0-2', 'certificates', 0.2],
    ['blackhole-0-6', 'certificates', 0.6],
    ['blackhole-0-95', 'certificates', 0.95],
    ['singularity', 'contact', 0.5],
  ];
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    for (const [shot, id, sp] of FRAMES) {
      test(`webgl ${shot} (${name})`, async ({ page }) => {
        await page.setViewportSize(viewport);
        const [a, b] = stopRange(id);
        await page.goto(`/?freeze&p=${(a + (b - a) * sp).toFixed(4)}`);
        await page.waitForFunction(() => document.documentElement.dataset.webgl === 'on');
        await page.waitForTimeout(1500);
        await expect(page).toHaveScreenshot(`webgl-${shot}-${name}.png`, { maxDiffPixelRatio: 0.02 });
      });
    }
  }
});
