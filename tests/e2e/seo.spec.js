import { test, expect } from './fixtures.js';

/** Search and social metadata (plan Phase 8 item 7). */

test('one h1, and every section is labelled by a heading', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveCount(1);
  const unlabelled = await page.evaluate(() =>
    [...document.querySelectorAll('main section')]
      .filter((s) => {
        const id = s.getAttribute('aria-labelledby');
        const el = id && document.getElementById(id);
        return !el || !/^H[1-6]$/.test(el.tagName);
      })
      .map((s) => s.id)
  );
  expect(unlabelled).toEqual([]);
});

test('canonical, description, Open Graph and Twitter tags point at anmolk.dev', async ({ page, request }) => {
  await page.goto('/');
  const meta = (sel) => page.locator(sel).getAttribute('content');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://anmolk.dev/');
  expect(await meta('meta[name="description"]')).toBeTruthy();
  for (const p of ['og:title', 'og:description', 'og:type', 'og:image', 'og:image:alt']) {
    expect(await meta(`meta[property="${p}"]`), p).toBeTruthy();
  }
  expect(await meta('meta[property="og:url"]')).toBe('https://anmolk.dev/');
  const image = await meta('meta[property="og:image"]');
  expect(image).toMatch(/^https:\/\/anmolk\.dev\//);
  expect(await meta('meta[name="twitter:card"]')).toBe('summary_large_image');
  // The image is served by this build (same path, local origin).
  const res = await request.get(new URL(image).pathname);
  expect(res.ok()).toBe(true);
  expect(res.headers()['content-type']).toMatch(/image\/jpeg/);
});

test('sitemap.xml lists anmolk.dev and robots.txt points at it', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('<loc>https://anmolk.dev/</loc>');
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Sitemap: https://anmolk.dev/sitemap.xml');
});
