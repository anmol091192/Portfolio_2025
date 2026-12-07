#!/usr/bin/env node
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { parseFeed } from './lib/parseFeed.mjs';
import { parseDetailPage } from './lib/parseDetailPage.mjs';
import { pickBest, rejectReasons } from './lib/filter.mjs';
import { makeCaption } from './lib/caption.mjs';
import { rotate } from './lib/rotate.mjs';
import {
  analyse,
  deletePublicFiles,
  fetchBuffer,
  fetchText,
  publicSrc,
  readGallery,
  variantFiles,
  writeGallery,
  writeText,
  writeVariants,
} from './lib/io.mjs';

/**
 * Monthly JWST update (plan Phase 7): picks the newest suitable ESA/Webb
 * Picture of the Month and rotates it into the gallery.
 *
 *   node scripts/jwst/update-gallery.mjs [--dry-run] [--gallery <json>]
 *        [--public <dir>] [--out <dir>] [--summary <file.md>]
 *
 * Exit 0: updated, or nothing new / nothing suitable (gallery unchanged).
 * Exit 1: the feed or a page could not be fetched or parsed, so the
 * workflow run fails visibly instead of silently never updating again.
 */
export const FEED_URL = 'https://esawebb.org/images/potm/feed/';
const FIRST_RUN_LIMIT = 3; // with no POTM image yet, look at the newest few only
const LICENSE = 'CC BY 4.0';

const describeRejected = (r) => `- ${r.id} “${r.title}”: ${r.reasons.join('; ')}`;

export const run = async ({
  argv = process.argv.slice(2),
  fetchImpl = fetch,
  now = new Date(),
  log = console.log,
  error = console.error,
  env = process.env,
} = {}) => {
  let args;
  try {
    args = parseArgs({
      args: argv,
      options: {
        'dry-run': { type: 'boolean', default: false },
        gallery: { type: 'string', default: 'src/data/jwstGallery.json' },
        public: { type: 'string', default: 'public' },
        out: { type: 'string' },
        summary: { type: 'string' },
      },
    }).values;
  } catch (err) {
    error(`JWST update: ${err.message}`);
    return 1;
  }
  const dryRun = args['dry-run'];
  const galleryPath = path.resolve(args.gallery);
  const publicDir = path.resolve(args.public);
  const outDir = path.resolve(args.out ?? path.join(publicDir, 'assets/images/jwst'));

  try {
    const gallery = await readGallery(galleryPath);
    const items = parseFeed(await fetchText(FEED_URL, fetchImpl));
    const known = new Set(gallery.images.map((img) => img.id));
    const newest = gallery.images
      .filter((img) => img.source === 'potm' && img.publishedAt)
      .map((img) => img.publishedAt)
      .sort()
      .at(-1);
    const fresh = items
      .filter((item) => !known.has(item.id) && (!newest || item.pubDate > newest))
      .slice(0, newest ? undefined : FIRST_RUN_LIMIT);

    if (fresh.length === 0) {
      log(`No new Picture of the Month${newest ? ` since ${newest.slice(0, 10)}` : ''}; gallery unchanged.`);
      return 0;
    }

    const rejected = [];
    const candidates = [];
    for (const item of fresh) {
      const page = parseDetailPage(await fetchText(item.link, fetchImpl), item.link);
      const meta = { id: item.id, title: page.title || item.title, width: page.width, height: page.height };
      const early = rejectReasons(meta);
      if (!page.download) early.push('no JPEG/PNG download on the page');
      if (early.length) {
        rejected.push({ ...meta, reasons: early });
        continue;
      }
      const buffer = await fetchBuffer(page.download.url, fetchImpl);
      const stats = await analyse(buffer);
      const full = { ...meta, width: stats.width, height: stats.height, luminance: stats.luminance, colourfulness: stats.colourfulness };
      const reasons = rejectReasons(full);
      if (reasons.length) rejected.push({ ...full, reasons });
      else candidates.push({ ...full, item, page, buffer, focal: stats.focal });
    }

    const best = pickBest(candidates);
    const rejectedText = rejected.length ? `\n\nRejected:\n${rejected.map(describeRejected).join('\n')}` : '';
    if (!best) {
      log(`No suitable image among ${fresh.map((f) => f.id).join(', ')}; gallery unchanged.${rejectedText}`);
      return 0;
    }

    const today = now.toISOString().slice(0, 10);
    const files = variantFiles(best.id);
    const entry = {
      id: best.id,
      title: best.title,
      caption: makeCaption(best.page.description),
      credit: best.page.credit,
      license: LICENSE,
      sourceUrl: best.item.link,
      src: publicSrc(publicDir, outDir, files.desktop),
      srcMobile: publicSrc(publicDir, outDir, files.mobile),
      addedAt: today,
      publishedAt: best.item.pubDate,
      focal: best.focal,
      source: 'potm',
    };
    const result = rotate(gallery, entry, { today });
    const target = result.slot ?? 'the pool (every slot is pinned)';
    const summary = [
      `## JWST: ${entry.title} → ${target}`,
      '',
      `- Source: ${entry.sourceUrl}`,
      `- Credit: ${entry.credit.replace(/\n/g, ' / ')}`,
      `- Caption: ${entry.caption}`,
      `- Size: ${best.width}×${best.height}, luminance ${best.luminance.toFixed(2)}, colourfulness ${best.colourfulness.toFixed(2)}`,
      result.replaced ? `- Replaces ${result.replaced} in the ${result.slot} slot (it stays in the pool)` : null,
      result.removed.length ? `- Pruned from the pool: ${result.removed.join(', ')}` : null,
    ]
      .filter((line) => line !== null)
      .join('\n');

    if (dryRun) {
      log(`${summary}${rejectedText}\n\n(dry run: nothing written)`);
      return 0;
    }

    await writeVariants(best.buffer, outDir, best.id);
    await writeGallery(galleryPath, result.gallery);
    await deletePublicFiles(publicDir, result.filesToDelete);
    const body = `${summary}${rejectedText}\n\nLook at the image before merging: merging deploys it.`;
    if (args.summary) await writeText(path.resolve(args.summary), `${body}\n`);
    if (env.GITHUB_OUTPUT) {
      // One line each: a newline in feed text must not forge another output.
      const title = `JWST: ${entry.title} → ${target}`.replace(/\s+/g, ' ');
      appendFileSync(env.GITHUB_OUTPUT, `changed=true\ntitle=${title}\n`);
    }
    log(body);
    return 0;
  } catch (err) {
    error(`JWST update failed: ${err.message}`);
    return 1;
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run();
}
