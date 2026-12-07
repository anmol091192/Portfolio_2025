import { test as base, expect } from '@playwright/test';

/**
 * Shared fixture: every test fails if the page logs a console error/warning
 * or throws. This is the "no new console errors" clause of the regression
 * gate, enforced in one place instead of re-asserted per test.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const problems = [];
    page.on('console', (msg) => {
      if (['error', 'warning'].includes(msg.type())) {
        problems.push(`[console.${msg.type()}] ${msg.text()}`);
      }
    });
    page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));

    await use(page);

    expect(problems, 'unexpected console output').toEqual([]);
  },
});

export { expect };

/** Narrative order of the sections currently in the DOM (Phase 0 baseline). */
export const BASELINE_SECTIONS = ['home', 'about', 'experience', 'projects', 'certificates', 'contact'];

export const VIEWPORTS = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
};

/** Waits for the app's initial scroll-to-home to settle. */
export async function gotoHome(page) {
  await page.goto('/');
  await page.waitForSelector('#home');
  // "Lands on home" means the launch pad fills the screen. Under heavy
  // parallel load the initial anchor can still drift by ~20px (logged in
  // docs/product-review.md), so allow a small tolerance, then pin the
  // position exactly so later assertions and screenshots are deterministic.
  await page.waitForFunction(() => {
    const home = document.getElementById('home');
    return home && Math.abs(window.scrollY - home.offsetTop) < 32;
  });
  await page.evaluate(() => {
    const prev = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(0, document.getElementById('home').offsetTop);
    document.documentElement.style.scrollBehavior = prev;
  });
}
