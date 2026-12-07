import content from '../../src/data/portfolioContent.json' with { type: 'json' };
import { test, expect, gotoHome, jumpTo } from './fixtures.js';

/** Live Apps: the owner's deployed side projects. */

const APPS = content.apps.items;

test('every app card shows its name, status and a loaded screenshot', async ({ page }) => {
  await gotoHome(page);
  await jumpTo(page, 'apps');
  for (const app of APPS) {
    const card = page.locator('#apps li').filter({ hasText: app.name });
    await expect(card).toHaveCount(1);
    await expect(card.getByRole('heading', { name: app.name })).toBeVisible();
    if (app.status) await expect(card).toContainText(app.status);
    const img = card.getByRole('img', { name: `Screenshot of ${app.name}` });
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
  }
});

test('"Launch app" links point at the live apps and open safely', async ({ page }) => {
  await gotoHome(page);
  const links = page.locator('#apps').getByRole('link', { name: /^Launch / });
  await expect(links).toHaveCount(APPS.length);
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
