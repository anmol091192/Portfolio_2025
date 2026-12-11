import AxeBuilder from '@axe-core/playwright';
import { test, expect, SECTIONS, gotoHome, jumpTo, photosReady } from './fixtures.js';

const blocking = (violations) =>
  violations
    .filter((v) => ['serious', 'critical'].includes(v.impact))
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

test('axe: no serious or critical violations', async ({ page }) => {
  await gotoHome(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(blocking(violations)).toEqual([]);
});

// Contrast is computed against whatever is behind the text, so check each
// stop with its real backdrop image loaded and on screen.
test('axe: colour contrast holds over every backdrop', async ({ page }) => {
  test.setTimeout(90_000);
  await gotoHome(page);
  for (const id of SECTIONS) {
    await jumpTo(page, id);
    await photosReady(page, `#${id}`);
    const { violations } = await new AxeBuilder({ page }).include(`#${id}`).withRules(['color-contrast']).analyze();
    expect(blocking(violations), id).toEqual([]);
  }
});

test('keyboard: Tab reaches every control, and focus is always visible', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari skips links on Tab by default');
  test.setTimeout(90_000);
  await gotoHome(page);
  const expected = await page.evaluate(() => {
    const sel = 'a[href], button:not([disabled]), input, textarea, select, summary, [tabindex]:not([tabindex="-1"])';
    // tabIndex -1: deliberately out of the Tab order (the invisible buttons
    // over the rocket that open the game; "Keep flying" is the keyboard way in).
    return [...document.querySelectorAll(sel)].filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0).length;
  });

  const seen = new Set();
  const invisible = [];
  for (let i = 0; i < expected + 5; i += 1) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      if (!el.dataset.tabWalk) el.dataset.tabWalk = String(Math.random());
      const s = getComputedStyle(el);
      const visible =
        (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== 'none');
      return { key: el.dataset.tabWalk, visible, label: `${el.tagName} ${el.textContent.trim().slice(0, 40)}` };
    });
    if (!info) continue;
    seen.add(info.key);
    if (!info.visible) invisible.push(info.label);
  }
  expect(invisible).toEqual([]);
  expect(seen.size).toBeGreaterThanOrEqual(expected);
});
