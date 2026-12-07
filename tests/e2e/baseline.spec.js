import { test, expect, SECTIONS, gotoHome, launchPadTop } from './fixtures.js';

/**
 * Page-level guarantees carried from Phase 0: clean console, bottom-up DOM
 * order, the launch-pad landing, the skip link, assets and layout overflow.
 */

test('loads with no console errors and lands on the launch pad', async ({ page }) => {
  await gotoHome(page);
  const top = await launchPadTop(page);
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - top)).toBeLessThan(2);
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
});

test('sections are in the DOM in reverse narrative order', async ({ page }) => {
  await gotoHome(page);
  const ids = await page.$$eval('main#main-content > section', (els) => els.map((e) => e.id));
  expect(ids).toEqual([...SECTIONS].reverse());
});

test('skip link moves focus to main content', async ({ page, browserName }) => {
  await gotoHome(page);
  // Safari only tabs to links with Option held (its default preference).
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main-content$/);
});

test('every local asset referenced by the page resolves', async ({ page, request }) => {
  await gotoHome(page);
  const urls = await page.evaluate(() => {
    const found = new Set();
    // data-src: backdrop photos that are not loaded yet (deferred) still count.
    document.querySelectorAll('[href^="/assets/"], [src^="/assets/"], [data-src^="/assets/"]').forEach((el) => {
      found.add(el.getAttribute('href') || el.getAttribute('src') || el.getAttribute('data-src'));
    });
    return [...found];
  });
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    const res = await request.get(url);
    expect(res.status(), url).toBe(200);
  }
});

const OVERFLOW_VIEWPORTS = [
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

for (const viewport of OVERFLOW_VIEWPORTS) {
  test(`no horizontal overflow at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await gotoHome(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
