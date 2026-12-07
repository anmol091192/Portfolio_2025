#!/usr/bin/env node
/**
 * Bundle budget (plan Phase 3 / Phase 8), run after `vite build`:
 * - the entry chunk grows by < 20 KB gzip over the Phase 0 Vite baseline;
 * - three.js is not in the entry chunk (it must stay lazy);
 * - the lazy three.js chunk is < 250 KB gzip.
 */
import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, process.argv[2] || 'dist');
const baseline = JSON.parse(await readFile(join(root, 'scripts/bundle-baseline.json'), 'utf8'));

const ENTRY_GROWTH_KB = 20;
const THREE_CHUNK_KB = 250;
// Strings only three.js's renderer contains.
const THREE_MARKER = /WebGLRenderer|THREE\.WebGLRenderer|WEBGL_lose_context.*WebGLRenderTarget/;

const kb = (bytes) => bytes / 1024;
const html = await readFile(join(dist, 'index.html'), 'utf8');
const entryPath = html.match(/<script[^>]+type="module"[^>]+src="\/([^"]+\.js)"/)?.[1];
if (!entryPath) throw new Error('No module entry script found in dist/index.html');

const assets = join(dist, 'assets');
const chunks = [];
for (const name of await readdir(assets)) {
  if (!name.endsWith('.js')) continue;
  const code = await readFile(join(assets, name));
  chunks.push({ name, gzip: kb(gzipSync(code).length), code: code.toString('utf8') });
}

const entry = chunks.find((c) => `assets/${c.name}` === entryPath);
const threeChunks = chunks.filter((c) => c !== entry && THREE_MARKER.test(c.code));
const failures = [];

const growth = entry.gzip - baseline.vite.entryJs;
console.log(`entry ${entry.name}: ${entry.gzip.toFixed(2)} KB gzip (${growth >= 0 ? '+' : ''}${growth.toFixed(2)} KB vs Phase 0)`);
if (growth >= ENTRY_GROWTH_KB) failures.push(`entry grew ${growth.toFixed(2)} KB (budget < ${ENTRY_GROWTH_KB} KB)`);
if (THREE_MARKER.test(entry.code)) failures.push('three.js is in the entry chunk; it must be lazy-loaded');

if (threeChunks.length === 0) {
  console.log('no three.js chunk found (3D not built yet?)');
} else {
  for (const c of threeChunks) {
    console.log(`three.js chunk ${c.name}: ${c.gzip.toFixed(2)} KB gzip`);
    if (c.gzip >= THREE_CHUNK_KB) failures.push(`${c.name} is ${c.gzip.toFixed(2)} KB (budget < ${THREE_CHUNK_KB} KB)`);
  }
}

if (failures.length) {
  console.error(`\nBundle budget failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log('bundle budget ok');
