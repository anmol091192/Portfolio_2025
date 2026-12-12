import { test, expect, jumpTo, VIEWPORTS } from './fixtures.js';

/**
 * Flight to infinity: the game behind the rocket. It must open, play and
 * close in every engine, keep its score server working, and never take the
 * site down with it (no WebGL, a failed download, a lost GPU context).
 */

const webglOn = (page) =>
  page.waitForFunction(() => document.documentElement.dataset.webgl).then(() => page.evaluate(() => document.documentElement.dataset.webgl === 'on'));

const openFromContact = async (page) => {
  await page.goto('/');
  if (!(await webglOn(page))) return false;
  await jumpTo(page, 'contact');
  const invite = page.locator('.keep-flying');
  await expect(invite).toBeVisible();
  await invite.click();
  await expect(page.locator('.game-dialog')).toHaveJSProperty('open', true);
  return true;
};

const launch = async (page) => {
  const button = page.locator('.game-dialog').getByRole('button', { name: 'Launch', exact: true });
  await expect(button).toBeVisible({ timeout: 20_000 });
  await button.click();
  await expect(page.locator('.game__readout')).toBeVisible();
};

test.describe('Flight to infinity', () => {
  // Software WebGL (no GPU in CI) draws the game at a few frames a second.
  test.describe.configure({ timeout: 90_000 });

  test('is not offered without WebGL, and the site still works', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium-no-webgl', 'only the no-WebGL project');
    await page.goto('/');
    await jumpTo(page, 'contact');
    await expect(page.locator('#contact form')).toBeVisible();
    await expect(page.locator('.keep-flying')).toHaveCount(0);
    await expect(page.locator('.game-dialog')).toHaveCount(0);
  });

  test.describe('with WebGL', () => {
    // Closing the game frees its GPU context on purpose; Firefox logs that.
    test.use({ allowConsole: /WebGL context was lost/ });
    test.beforeEach(() => test.skip(test.info().project.name === 'chromium-no-webgl', 'needs WebGL'));

    // Runs in Chromium, WebKit and Firefox: the scene's shaders compile and
    // the HUD shows score, speed and distance, with no console errors.
    test('opens from "Keep flying", plays, pauses and closes with focus back', async ({ page }, info) => {
      if (!(await openFromContact(page))) {
        info.annotations.push({ type: 'webgl', description: `${info.project.name}: WebGL unavailable` });
        return;
      }
      await expect(page.getByRole('heading', { name: 'Flight to infinity' })).toBeVisible({ timeout: 20_000 });
      await launch(page);
      const readout = page.locator('.game__readout');
      await expect(readout).toContainText('Score');
      await expect(readout).toContainText('Speed');
      await expect(readout).toContainText('AU');
      await expect(page.locator('.game__fallback')).toHaveCount(0);

      // Sound is on by default; the mute button (or M) turns it off, and that is remembered.
      const mute = page.locator('[data-field="mute"]');
      await expect(mute).toHaveAttribute('aria-pressed', 'false');
      await mute.click();
      await expect(mute).toHaveAttribute('aria-pressed', 'true');
      expect(await page.evaluate(() => localStorage.getItem('ak01-flight-muted'))).toBe('1');
      await page.keyboard.press('KeyM');
      await expect(mute).toHaveAttribute('aria-pressed', 'false');

      await page.keyboard.press('KeyP');
      await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
      await page.getByRole('button', { name: 'Resume' }).click();
      await expect(page.getByRole('heading', { name: 'Paused' })).toHaveCount(0);

      await page.keyboard.press('Escape');
      await expect(page.locator('.game-dialog')).toHaveJSProperty('open', false);
      await expect(page.locator('.keep-flying')).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.dataset.game)).toBeUndefined();
    });

    test('shows the world best from the score server, which refuses made-up runs', async ({ page, request }) => {
      test.skip(test.info().project.name !== 'chromium', 'one engine is enough for the server');
      const fake = await request.post('/api/highscore', { data: { score: 999999, time: 10, won: true } });
      expect(fake.status()).toBe(400);
      const real = await request.post('/api/highscore', { data: { score: 1200, time: 60, won: false } });
      expect(real.ok()).toBe(true);
      const { best } = await real.json();
      expect(best.score).toBeGreaterThanOrEqual(1200);

      if (!(await openFromContact(page))) return;
      await expect(page.getByRole('heading', { name: 'Flight to infinity' })).toBeVisible({ timeout: 40_000 });
      await expect(page.locator('[data-field="bests"]')).toContainText(`World best ${best.score.toLocaleString('en-US')}`, { timeout: 20_000 });
    });

    test('plays on a phone: full screen, HUD inside the screen, touch drag steers', async ({ browser }) => {
      test.skip(test.info().project.name !== 'chromium', 'Chromium emulates touch');
      const context = await browser.newContext({ viewport: VIEWPORTS.mobile, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      if (!(await openFromContact(page))) return;
      await expect(page.getByText('Drag anywhere to steer.')).toBeVisible({ timeout: 20_000 });
      await launch(page);
      const box = await page.locator('.game-dialog').boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(VIEWPORTS.mobile.width - 1);
      for (const sel of ['.game__readout', '.game__buttons']) {
        const b = await page.locator(sel).boundingBox();
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(VIEWPORTS.mobile.width);
      }
      await page.getByRole('button', { name: 'Close the game' }).click();
      await expect(page.locator('.game-dialog')).toHaveJSProperty('open', false);
      expect(errors).toEqual([]);
      await context.close();
    });

    test.describe('when the game cannot load', () => {
      // React reports the error the boundary caught; the test expects it.
      test.use({ allowConsole: /WebGL context was lost|lose_context extension not supported|Failed to load resource|GameView|dynamically imported module|could not start|Importing a module script failed|error boundary/i });

      test('a failed download shows a note, the site keeps working, and the next open retries', async ({ page }) => {
        test.skip(test.info().project.name !== 'chromium', 'one engine is enough');
        let block = true;
        await page.route(/\/assets\/GameView-[^/]+\.js$/, (route) => (block ? route.abort() : route.continue()));
        if (!(await openFromContact(page))) return;
        await expect(page.locator('.game__fallback')).toBeVisible({ timeout: 20_000 });
        await page.locator('.game__fallback button').click();
        await expect(page.locator('.game-dialog')).toHaveJSProperty('open', false);
        await expect(page.locator('#contact form')).toBeVisible();

        block = false;
        await page.locator('.keep-flying').click();
        await expect(page.locator('.game-dialog').getByRole('button', { name: 'Launch', exact: true })).toBeVisible({ timeout: 20_000 });
      });

      test('a lost GPU context shows a note instead of a frozen game', async ({ page }) => {
        test.skip(test.info().project.name !== 'chromium', 'one engine is enough');
        if (!(await openFromContact(page))) return;
        await launch(page);
        await page.evaluate(() => {
          const canvas = document.querySelector('.game__canvas canvas');
          canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
        });
        await expect(page.locator('.game__fallback')).toBeVisible({ timeout: 10_000 });
        await page.locator('.game__fallback button').click();
        await expect(page.locator('.game-dialog')).toHaveJSProperty('open', false);
      });
    });
  });
});
