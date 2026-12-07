#!/usr/bin/env node
/**
 * The social preview image (og:image, 1200x630), cut from the launch-pad
 * visual baseline so it always matches the real page. Re-run after the
 * launch pad changes and its baseline is regenerated:
 *   node scripts/make-og-image.mjs
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'tests/e2e/__screenshots__/visual.spec.js/launch-pad-desktop-chromium-no-webgl.png');
const out = path.join(root, 'public/og-image.jpg');

// 1280x800 frame: keep 1280x672 (1200:630) from y=60, above the rail.
await sharp(source)
  .extract({ left: 0, top: 60, width: 1280, height: 672 })
  .resize(1200, 630)
  .jpeg({ quality: 85, mozjpeg: true })
  .toFile(out);
console.log(`wrote ${path.relative(root, out)}`);
