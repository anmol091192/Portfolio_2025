import { stopRange } from '../../src/journey/ranges.js';
import { test, expect, jumpTo } from './fixtures.js';

/** The black hole, the flash and the Singularity (plan Phase 6). */

const at = (id, sp) => {
  const [a, b] = stopRange(id);
  return (a + (b - a) * sp).toFixed(4);
};
const webglState = (page) =>
  page.waitForFunction(() => document.documentElement.dataset.webgl).then(() => page.evaluate(() => document.documentElement.dataset.webgl));

const measureFps = (page) =>
  page.evaluate(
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

test.describe('ending', () => {
  test.beforeEach(() => test.skip(test.info().project.name === 'chromium-no-webgl', 'needs WebGL'));

  // Safari is the usual WebGL troublemaker, so this runs in every engine.
  // A shader that fails to compile logs a console error (the fixture fails
  // the test) and the canvas falls back (data-webgl turns off).
  test('the black hole and Singularity shaders compile with no console errors', async ({ page }, info) => {
    for (const p of [at('certificates', 0.6), at('contact', 0.5)]) {
      await page.goto(`/?freeze&p=${p}`);
      const state = await webglState(page);
      if (state !== 'on') {
        info.annotations.push({ type: 'webgl', description: `${info.project.name}: WebGL unavailable, static ending shown` });
        return;
      }
      await page.waitForTimeout(1500);
      expect(await page.evaluate(() => document.documentElement.dataset.webgl)).toBe('on');
    }
  });

  test('the flash plays once on the way in, and never blocks the form', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'one engine is enough for the timing');
    await page.goto(`/?p=${at('certificates', 0.7)}`);
    expect(await webglState(page)).toBe('on');
    const flash = page.locator('[data-flash]');
    await expect(flash).toHaveCSS('pointer-events', 'none');
    await page.waitForTimeout(500);
    await jumpTo(page, 'contact');
    await expect(flash).toHaveAttribute('data-count', '1', { timeout: 5_000 });
  });

  test('the contact form works mid-transition (EmailJS mocked)', async ({ page }) => {
    let sent = false;
    await page.route('**/api.emailjs.com/**', (route) => {
      sent = true;
      return route.fulfill({ status: 200, contentType: 'text/plain', body: 'OK' });
    });
    // Just past the boundary: the flash zone, Singularity fading in.
    await page.goto(`/?p=${at('contact', 0.02)}`);
    await webglState(page);
    await page.fill('#name', 'Test Visitor');
    await page.fill('#email', 'visitor@example.com');
    await page.fill('#subject', 'Hello');
    await page.fill('#message', 'Testing the form mid-transition');
    await page.getByRole('button', { name: /send message/i }).click();
    await expect(page.getByRole('status')).toBeVisible();
    expect(sent).toBe(true);
  });

  test('focus never lands on anything hidden behind the canvas', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit skips links on Tab by default');
    // Each Tab waits on a frame of the black hole, slow in software WebGL.
    test.setTimeout(60_000);
    await page.goto(`/?p=${at('certificates', 0.5)}`);
    await webglState(page);
    await page.locator('#certificates').getByRole('link').first().focus();
    for (let i = 0; i < 20; i += 1) {
      const problem = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        if (el.closest('.journey-canvas')) return 'focus reached the canvas';
        if (getComputedStyle(el).visibility === 'hidden') return `${el.outerHTML.slice(0, 80)} is hidden`;
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!hit) return null; // scrolled just out of view
        if (hit.closest('.journey-canvas, [data-flash]')) return `${el.outerHTML.slice(0, 80)} is covered`;
        return null;
      });
      expect(problem).toBeNull();
      await page.keyboard.press('Tab');
    }
  });

  test('fps sample at the black hole on the high and low tiers (soft check, logged)', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'one engine');
    for (const tier of ['high', 'low']) {
      await page.goto(`/?tier=${tier}&p=${at('certificates', 0.5)}`);
      expect(await webglState(page)).toBe('on');
      await expect(page.locator('.journey-canvas')).toHaveAttribute('data-tier', tier);
      await page.waitForTimeout(1000);
      const fps = await measureFps(page);
      info.annotations.push({ type: 'fps', description: `${fps.toFixed(1)} fps over 3 s at the black hole (${tier})` });
      console.log(`[fps] black hole ${tier}: ${fps.toFixed(1)}`);
      expect(fps).toBeGreaterThan(0);
    }
  });
});

test('reduced motion: no flash element at all', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/?p=${at('contact', 0.5)}`);
  await page.waitForSelector('#contact');
  await expect(page.locator('[data-flash]')).toHaveCount(0);
});
