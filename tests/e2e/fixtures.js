import { test as base, expect } from '@playwright/test';
import { JOURNEY } from '../../src/journey/config.js';

/**
 * Shared fixture: every test fails if the page logs a console error/warning
 * or throws. This is the "no new console errors" clause of the regression
 * gate, enforced in one place instead of re-asserted per test.
 */
export const test = base.extend({
  // A test that provokes a warning on purpose (a lost WebGL context) allows
  // it with test.use({ allowConsole: /…/ }) and asserts it itself.
  allowConsole: [null, { option: true }],
  page: async ({ page, allowConsole }, use) => {
    const problems = [];
    page.on('console', (msg) => {
      // Chromium's GPU driver logs this when Playwright reads the canvas back
      // for a screenshot: the test causes it, not the site.
      if (/GPU stall due to ReadPixels/.test(msg.text())) return;
      if (allowConsole?.test(msg.text())) return;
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

/** Narrative order of the journey stops, straight from the app's config. */
export const SECTIONS = JOURNEY.map((stop) => stop.id);

export const VIEWPORTS = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
};

/** Document-relative top of the launch pad (where the visitor lands). */
export const launchPadTop = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('#home [data-landing]');
    return Math.round(el.getBoundingClientRect().top + window.scrollY);
  });

/** Opens the site and waits for the initial landing on the launch pad. */
export async function gotoHome(page) {
  await page.goto('/');
  await page.waitForSelector('#home [data-landing]');
  // Under heavy parallel load the initial anchor can still drift by ~20px
  // (logged in docs/product-review.md), so allow a small tolerance, then pin
  // the position exactly so later assertions and screenshots are stable.
  await page.waitForFunction(() => {
    const el = document.querySelector('#home [data-landing]');
    const top = el.getBoundingClientRect().top + window.scrollY;
    return Math.abs(window.scrollY - top) < 32;
  });
  await page.evaluate(() => {
    const el = document.querySelector('#home [data-landing]');
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: 'auto' });
  });
}

/** Jumps (no smooth scroll) so a section's top is at the top of the screen. */
export async function jumpTo(page, id) {
  await page.evaluate((sectionId) => {
    const el = document.getElementById(sectionId);
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: 'auto' });
  }, id);
}

/**
 * Waits until every image on screen (inside `scope`, if given) has loaded.
 * Backdrop photos get their src only once near the screen after load
 * (useNearViewport) and carry data-deferred until then; an <img> without a
 * src reports complete, so that marker is checked too.
 */
export const photosReady = (page, scope = '') =>
  page.waitForFunction((sel) => {
    const imgs = [...document.querySelectorAll(`${sel} img`.trim())].filter((i) => {
      const r = i.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight && r.width > 0;
    });
    return imgs.every((i) => !i.hasAttribute('data-deferred') && i.complete);
  }, scope);
