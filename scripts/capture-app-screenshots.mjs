#!/usr/bin/env node
/**
 * Captures a 1280x800 screenshot of each live app listed in
 * portfolioContent.json (apps.items[].url) and saves it as WebP at the
 * item's `screenshot` path under public/.
 *
 * It visits the real, public sites, so run it by hand only (never in CI):
 *   node scripts/capture-app-screenshots.mjs            # every app
 *   node scripts/capture-app-screenshots.mjs steadfast  # one app by id
 */
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const content = JSON.parse(await readFile(join(root, 'src/data/portfolioContent.json'), 'utf8'));
const only = process.argv[2];
const apps = content.apps.items.filter((app) => !only || app.id === only);

if (apps.length === 0) {
  console.error(only ? `No app with id "${only}".` : 'No apps in portfolioContent.json.');
  process.exit(1);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  for (const app of apps) {
    if (!app.url?.startsWith('https://') || !app.screenshot?.startsWith('/assets/')) {
      console.warn(`skip ${app.id}: needs an https url and an /assets/ screenshot path`);
      continue;
    }
    await page.goto(app.url, { waitUntil: 'networkidle', timeout: 60_000 });
    const png = await page.screenshot({ type: 'png' });
    const out = join(root, 'public', app.screenshot);
    await mkdir(dirname(out), { recursive: true });
    await sharp(png).webp({ quality: 82 }).toFile(out);
    console.log(`saved ${app.id} -> public${app.screenshot}`);
  }
} finally {
  await browser.close();
}
