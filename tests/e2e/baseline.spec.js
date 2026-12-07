import AxeBuilder from '@axe-core/playwright';
import { test, expect, BASELINE_SECTIONS, VIEWPORTS, gotoHome } from './fixtures.js';

/**
 * Characterisation tests (Phase 0). Written against the CRA build *before*
 * the Vite migration and run unchanged afterwards: they pin down what the
 * site does today so the migration (and later phases) can't silently break it.
 */

test.describe('baseline behaviour', () => {
  test('loads with no console errors and lands on #home', async ({ page }) => {
    await gotoHome(page);
    const home = await page.locator('#home').boundingBox();
    expect(home).not.toBeNull();
  });

  test('sections are in the DOM in reverse narrative order', async ({ page }) => {
    await gotoHome(page);
    const ids = await page.$$eval('main#main-content > section', (els) => els.map((e) => e.id));
    expect(ids).toEqual([...BASELINE_SECTIONS].reverse());
  });

  test('gauge dots jump to each section and move aria-current', async ({ page }) => {
    await gotoHome(page);
    for (const id of BASELINE_SECTIONS) {
      const label = id.charAt(0).toUpperCase() + id.slice(1);
      await page.getByRole('button', { name: `Go to ${label} section` }).click();
      await expect(page.getByRole('button', { name: `Go to ${label} section` })).toHaveAttribute(
        'aria-current',
        'true',
        { timeout: 10_000 }
      );
    }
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
      document.querySelectorAll('[href^="/assets/"], [src^="/assets/"]').forEach((el) => {
        found.add(el.getAttribute('href') || el.getAttribute('src'));
      });
      return [...found];
    });
    for (const url of urls) {
      const res = await request.get(url);
      expect(res.status(), url).toBe(200);
    }
  });

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`no horizontal overflow at ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await gotoHome(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test('axe: no serious or critical violations', async ({ page }) => {
    await gotoHome(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const blocking = violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    expect(blocking.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
  });
});

test.describe('contact form', () => {
  const EMAILJS = '**/api.emailjs.com/**';

  async function openContact(page) {
    await gotoHome(page);
    await page.locator('#contact').scrollIntoViewIfNeeded();
  }

  test('empty submit shows a validation error', async ({ page }) => {
    await openContact(page);
    // Bypass native `required` so the app's own validation message is exercised.
    await page.locator('#contact form').evaluate((f) => f.setAttribute('novalidate', ''));
    await page.getByRole('button', { name: /send message/i }).click();
    await expect(page.getByRole('alert')).toContainText('Please fill in all required fields.');
  });

  test('invalid email is rejected', async ({ page }) => {
    await openContact(page);
    await page.locator('#contact form').evaluate((f) => f.setAttribute('novalidate', ''));
    await page.fill('#name', 'Test');
    await page.fill('#email', 'not-an-email');
    await page.fill('#subject', 'Hi');
    await page.fill('#message', 'Hello');
    await page.getByRole('button', { name: /send message/i }).click();
    await expect(page.getByRole('alert')).toContainText('valid email');
  });

  test('valid submit shows success (EmailJS mocked, no real email sent)', async ({ page }) => {
    let sent = false;
    await page.route(EMAILJS, (route) => {
      sent = true;
      return route.fulfill({ status: 200, contentType: 'text/plain', body: 'OK' });
    });
    await openContact(page);
    await page.fill('#name', 'Test Visitor');
    await page.fill('#email', 'visitor@example.com');
    await page.fill('#subject', 'Hello');
    await page.fill('#message', 'Testing the form');
    await page.getByRole('button', { name: /send message/i }).click();
    await expect(page.getByRole('status')).toBeVisible();
    expect(sent).toBe(true);
  });
});

test.describe('visual baseline @visual', () => {
  // One engine is enough to catch visual regressions, and triples fewer
  // baselines to review; behaviour is still checked in all three browsers.
  test.skip(({ browserName }) => browserName !== 'chromium', 'visual baselines are Chromium-only');

  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`sections at ${name}`, async ({ page }) => {
      test.setTimeout(90_000); // six stable-frame screenshots in one test
      await page.setViewportSize(viewport);
      await gotoHome(page);
      for (const id of BASELINE_SECTIONS) {
        await page.locator(`#${id}`).scrollIntoViewIfNeeded();
        await page.evaluate((sectionId) => {
          const el = document.getElementById(sectionId);
          document.documentElement.style.scrollBehavior = 'auto';
          window.scrollTo(0, el.offsetTop);
        }, id);
        await page.waitForTimeout(400);
        await expect(page).toHaveScreenshot(`${id}-${name}.png`);
      }
    });
  }
});
