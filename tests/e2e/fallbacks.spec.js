import { stopRange } from '../../src/journey/ranges.js';
import { test, expect, gotoHome, jumpTo } from './fixtures.js';

/** The WebGL layer, and the static journey whenever it can't or shouldn't run. */

const webglState = (page) =>
  page.waitForFunction(() => document.documentElement.dataset.webgl).then(() =>
    page.evaluate(() => document.documentElement.dataset.webgl)
  );

const jwstBackdropVisibility = (page) =>
  page.evaluate(() => getComputedStyle(document.querySelector("#about [data-backdrop='jwst']")).visibility);

test('with WebGL: one hidden, click-through canvas replaces the photo backdrops', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'WebGL is guaranteed in the chromium project only');
  await gotoHome(page);
  expect(await webglState(page)).toBe('on');
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCount(1);
  const facts = await canvas.evaluate((el) => ({
    hidden: el.closest('[aria-hidden="true"]') !== null,
    pointer: getComputedStyle(el).pointerEvents,
    position: getComputedStyle(el.closest('.journey-canvas')).position,
  }));
  expect(facts).toEqual({ hidden: true, pointer: 'none', position: 'fixed' });
  expect(await jwstBackdropVisibility(page)).toBe('hidden');
});

test('clicks and focus reach the DOM above the canvas', async ({ page }) => {
  await gotoHome(page);
  await webglState(page);
  await jumpTo(page, 'about');
  const top = await page.evaluate(() => {
    const el = document.elementFromPoint(innerWidth * 0.7, innerHeight * 0.3);
    return el.tagName !== 'CANVAS' && !el.closest('.journey-canvas');
  });
  expect(top).toBe(true);
  const button = page.getByRole('navigation', { name: 'Journey' }).getByRole('button', { name: 'Projects', exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-current', 'step', { timeout: 10_000 });
  await page.getByRole('button', { name: 'Next image' }).first().focus();
  await expect(page.getByRole('button', { name: 'Next image' }).first()).toBeFocused();
});

test('without WebGL: no canvas and the static photos stay', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium-no-webgl', 'needs the WebGL-disabled project');
  await gotoHome(page);
  expect(await webglState(page)).toBe('off');
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(await jwstBackdropVisibility(page)).toBe('visible');
});

test('reduced motion: no canvas at all, static journey', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoHome(page);
  expect(await webglState(page)).toBe('off');
  await page.waitForTimeout(1000); // past the idle mount window
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(await jwstBackdropVisibility(page)).toBe('visible');
});

test('every browser ends in a consistent state', async ({ page }) => {
  await gotoHome(page);
  const state = await webglState(page);
  if (state === 'on') {
    await expect(page.locator('canvas')).toHaveCount(1);
    expect(await jwstBackdropVisibility(page)).toBe('hidden');
  } else {
    await expect(page.locator('canvas')).toHaveCount(0);
    expect(await jwstBackdropVisibility(page)).toBe('visible');
  }
});

test.describe('lost WebGL context', () => {
  // Our one warning, plus Firefox's own note about the lost context.
  test.use({ allowConsole: /WebGL context lost; showing the static version|WebGL context was lost/ });

  test('switches to the static version without a reload and warns exactly once', async ({ page }, info) => {
    const warnings = [];
    page.on('console', (msg) => {
      if (msg.type() === 'warning' && /\[journey\] WebGL context lost/.test(msg.text())) warnings.push(msg.text());
    });
    await gotoHome(page);
    test.skip((await webglState(page)) !== 'on', `${info.project.name}: no WebGL here`);
    await page.waitForSelector('.journey-canvas canvas');
    await page.evaluate(() => {
      window.__sameDocument = true;
      const canvas = document.querySelector('.journey-canvas canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      gl.getExtension('WEBGL_lose_context').loseContext();
    });
    await expect(page.locator('html')).toHaveAttribute('data-webgl', 'off');
    expect(await jwstBackdropVisibility(page)).toBe('visible');
    expect(await page.evaluate(() => window.__sameDocument)).toBe(true);
    await page.waitForTimeout(500);
    expect(warnings).toHaveLength(1);
  });
});

test('hidden tab: no frames are drawn while document.hidden', async ({ page }, info) => {
  // At the black hole the canvas animates continuously, so frames would
  // keep coming if anything ignored the hidden state.
  const [start, end] = stopRange('certificates');
  await page.goto(`/?p=${((start + end) / 2).toFixed(4)}`);
  test.skip((await webglState(page)) !== 'on', `${info.project.name}: no WebGL here`);
  const frames = () => page.evaluate(() => window.__journeyFrames ?? 0);
  await expect.poll(frames, { timeout: 10_000 }).toBeGreaterThan(5);
  const before = await frames();
  await page.waitForTimeout(500);
  expect(await frames(), 'animating while visible').toBeGreaterThan(before);

  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(300); // a frame already queued may still land
  const hidden = await frames();
  await page.waitForTimeout(1000);
  expect(await frames()).toBe(hidden);
});
