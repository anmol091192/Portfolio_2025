import { JOURNEY } from '../../src/journey/config.js';
import { test, expect, gotoHome, jumpTo } from './fixtures.js';

/** The mission rail (replaces the Phase 0 altitude-gauge tests). */

const rail = (page) => page.getByRole('navigation', { name: 'Journey' });

test('the rail lists all 7 stops in narrative order', async ({ page }) => {
  await gotoHome(page);
  const names = await rail(page).getByRole('button').allTextContents();
  expect(names.map((n) => n.trim())).toEqual(JOURNEY.map((s) => s.label));
});

test('rail buttons reach every section and move aria-current', async ({ page }) => {
  await gotoHome(page);
  // Walk upward and then back down to Earth.
  const order = [...JOURNEY.slice(1), JOURNEY[0]];
  for (const stop of order) {
    const button = rail(page).getByRole('button', { name: stop.label });
    await button.click();
    await expect(button).toHaveAttribute('aria-current', 'step', { timeout: 10_000 });
    await expect(page.locator(`#${stop.id}`)).toBeInViewport();
  }
});

test('aria-current follows plain scrolling', async ({ page }) => {
  await gotoHome(page);
  await jumpTo(page, 'projects');
  await expect(rail(page).getByRole('button', { name: 'PROJECTS' })).toHaveAttribute('aria-current', 'step');
  await expect(rail(page).getByRole('button', { name: 'EXPERIENCE' })).toHaveAttribute('data-state', 'done');
});

test('the ending turns the rail gold', async ({ page }) => {
  await gotoHome(page);
  await jumpTo(page, 'certificates');
  await expect(rail(page)).toHaveAttribute('data-accent', 'gold');
});

test('the mobile top bar shows the current stop name', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoHome(page);
  const current = rail(page).locator('.rail__current');
  await expect(current).toBeVisible();
  await expect(current).toContainText('Earth');
  await jumpTo(page, 'experience');
  await expect(current).toContainText('Experience');
});

test('"Scroll to ignite" lifts off and "Relaunch from Earth" returns', async ({ page }) => {
  await gotoHome(page);
  await page.getByRole('button', { name: /Scroll to ignite/ }).click();
  await expect(page.locator('#liftoff')).toBeInViewport({ timeout: 10_000 });
  await jumpTo(page, 'contact');
  await page.getByRole('button', { name: /Relaunch from Earth/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ timeout: 10_000 });
  const earth = page.getByRole('navigation', { name: 'Journey' }).getByRole('button', { name: 'EARTH' });
  await expect(earth).toHaveAttribute('aria-current', 'step', { timeout: 10_000 });
});

test('"Launch app" links point at the live apps and open safely', async ({ page }) => {
  await gotoHome(page);
  const links = page.locator('#apps').getByRole('link', { name: /^Launch / });
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute('href', /^https:\/\/[a-z]+\.anmolk\.dev\/?$/);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
  }
  await expect(page.locator('#apps').getByRole('link', { name: /^Launch Steadfast/ })).toHaveAttribute(
    'href',
    /steadfast\.anmolk\.dev/
  );
});

test('on a phone the launch pad fits name, highlights and both buttons', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoHome(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: /Scroll to ignite/ })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('link', { name: /Download resume/ })).toBeInViewport({ ratio: 1 });
});

test('lift-off and landing: HUD climbs, then everything returns to zero on the pad', async ({ page }) => {
  await gotoHome(page);
  const hud = page.locator('[data-telemetry] [data-field="t"]');
  await expect(hud).toHaveText('T+ 00:00');
  await jumpTo(page, 'about');
  await jumpTo(page, 'liftoff');
  await expect(hud).not.toHaveText('T+ 00:00');
  const mid = await page.locator('[data-telemetry] [data-field="alt"]').textContent();
  expect(parseFloat(mid)).toBeGreaterThan(0);
  await page.evaluate(() => {
    const el = document.querySelector('#home [data-landing]');
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: 'auto' });
  });
  await expect(hud).toHaveText('T+ 00:00');
  await expect(page.getByRole('navigation', { name: 'Journey' }).getByRole('button', { name: 'EARTH' })).toHaveAttribute(
    'aria-current',
    'step'
  );
});
