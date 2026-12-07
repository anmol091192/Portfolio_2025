import { rocketKeyframes } from '../../src/three/lib/placement.js';
import { test, expect } from './fixtures.js';

/** The 3D rocket, read through the ?debug overlay (WebGL project only). */

test.beforeEach(() => test.skip(test.info().project.name !== 'chromium', 'needs WebGL'));

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
]) {
  test(`the rocket box never overlaps text at any stop (${viewport.width}x${viewport.height})`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(viewport);
    for (const frame of rocketKeyframes()) {
      await page.goto(`/?freeze&debug&p=${frame.p.toFixed(4)}`);
      await page.waitForFunction(() => document.querySelector('[data-debug-overlay]')?.dataset.rocketBox);
      const overlay = page.locator('[data-debug-overlay]');
      await expect(overlay, frame.key).toHaveAttribute('data-overlap', 'false');
    }
  });
}

test('fps sample at a JWST stop (soft check, logged)', async ({ page }, info) => {
  await page.goto('/?p=0.3125');
  await page.waitForFunction(() => document.documentElement.dataset.webgl === 'on');
  await page.waitForTimeout(1000);
  const fps = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const start = performance.now();
        const tick = (now) => {
          frames += 1;
          if (now - start < 3000) requestAnimationFrame(tick);
          else resolve((frames * 1000) / (now - start));
        };
        requestAnimationFrame(tick);
      })
  );
  info.annotations.push({ type: 'fps', description: `${fps.toFixed(1)} fps over 3 s at about` });
  console.log(`[fps] about: ${fps.toFixed(1)}`);
  expect(fps).toBeGreaterThan(0);
});
