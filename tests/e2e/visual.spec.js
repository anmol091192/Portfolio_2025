import { test, expect, SECTIONS, VIEWPORTS, gotoHome, jumpTo } from './fixtures.js';

/**
 * One screenshot per screen of the journey. Home is two screens, so it is
 * captured as the launch pad (where the visitor lands) and lift-off.
 */
const SHOTS = ['launch-pad', 'liftoff', ...SECTIONS.filter((id) => id !== 'home')];

test.describe('visual @visual', () => {
  // One engine is enough to catch visual regressions; behaviour is still
  // checked in all three browsers.
  test.skip(({ browserName }) => browserName !== 'chromium', 'visual baselines are Chromium-only');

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
