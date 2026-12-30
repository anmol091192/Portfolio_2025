#!/usr/bin/env node
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { parseFeed } from './lib/parseFeed.mjs';
import { parseDetailPage } from './lib/parseDetailPage.mjs';
import { pickBest, rejectReasons } from './lib/filter.mjs';
import { rotate } from './lib/rotate.mjs';
import { SOURCES, feedItems, galleryId } from './lib/sources.mjs';
import { buildEntry, describePick } from './lib/entry.mjs';
import { TELESCOPES } from '../../src/journey/telescopes.js';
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
 * Weekly space-image update: for each source (ESA/Webb and ESA/Hubble
 * Picture of the Month, lib/sources.mjs), picks the newest suitable image
 * and rotates it into the gallery. At most one image per source per run.
 *
 *   node scripts/gallery/update-gallery.mjs [--dry-run] [--gallery <json>]
 *        [--public <dir>] [--out <dir>] [--summary <file.md>]
 *
 * Exit 0: updated, or nothing new / nothing suitable (gallery unchanged).
 * Exit 1: a feed or a page could not be fetched or parsed, so the workflow
 * run fails visibly instead of silently never updating again.
 */
// With no image from a source yet, look at its newest few only: each one
// that passes the page check costs a download of several MB.
const FIRST_RUN_LIMIT = 4;

const describeRejected = (r) => `- ${r.id} “${r.title}”: ${r.reasons.join('; ')}`;

/** The best new image from one source, or null; rejected ones go into `rejected`. */
const pickFromSource = async (source, gallery, { fetchImpl, rejected, notes }) => {
  const items = feedItems(source, parseFeed(await fetchText(source.feed, fetchImpl)));
  const known = new Set(gallery.images.map((img) => img.id));
  const newest = gallery.images
    .filter((img) => img.source === source.id && img.publishedAt)
    .map((img) => img.publishedAt)
    .sort()
    .at(-1);
  const fresh = items
    .filter((item) => !known.has(galleryId(source.telescope, item.id)) && (!newest || item.pubDate > newest))
    .slice(0, newest ? undefined : FIRST_RUN_LIMIT);
  if (fresh.length === 0) {
    notes.push(`${source.name}: nothing new${newest ? ` since ${newest.slice(0, 10)}` : ''}.`);
    return null;
  }

  const candidates = [];
  for (const item of fresh) {
    let html;
    try {
      html = await fetchText(item.link, fetchImpl);
    } catch (err) {
      if (err instanceof Error && err.message.endsWith(': HTTP 403')) {
        notes.push(`${source.name}: ${item.id} detail page returned HTTP 403; skipped and will retry next run.`);
        continue;
      }
      throw err;
    }
    const page = parseDetailPage(html, item.link);
    const meta = { id: galleryId(source.telescope, item.id), title: page.title || item.title, width: page.width, height: page.height };
    const early = rejectReasons(meta);
    if (!page.download) early.push('no JPEG/PNG download on the page');
    if (early.length) {
      rejected.push({ ...meta, reasons: early });
      continue;
    }
    const buffer = await fetchBuffer(page.download.url, fetchImpl);
    const stats = await analyse(buffer);
    const full = {
      ...meta,
      width: stats.width,
      height: stats.height,
      luminance: stats.luminance,
      colourfulness: stats.colourfulness,
      blankEdges: stats.blankEdges,
      windowColourfulness: stats.windowColourfulness,
    };
    const reasons = rejectReasons(full);
    if (reasons.length) rejected.push({ ...full, reasons });
    else candidates.push({ ...full, item, page, buffer, stats });
  }
  const best = pickBest(candidates);
  if (!best) notes.push(`${source.name}: no suitable image among ${fresh.map((f) => f.id).join(', ')}.`);
  return best ? { source, ...best } : null;
};

export const run = async ({
  argv = process.argv.slice(2),
  fetchImpl = fetch,
  now = new Date(),
  log = console.log,
  error = console.error,
  env = process.env,
  sources = SOURCES,
} = {}) => {
  let args;
  try {
    args = parseArgs({
      args: argv,
      options: {
        'dry-run': { type: 'boolean', default: false },
        gallery: { type: 'string', default: 'src/data/spaceGallery.json' },
        public: { type: 'string', default: 'public' },
        out: { type: 'string' },
        summary: { type: 'string' },
      },
    }).values;
  } catch (err) {
    error(`Gallery update: ${err.message}`);
    return 1;
  }
  const dryRun = args['dry-run'];
  const galleryPath = path.resolve(args.gallery);
  const publicDir = path.resolve(args.public);
  const outDir = path.resolve(args.out ?? path.join(publicDir, 'assets/images/gallery'));

  try {
    let gallery = await readGallery(galleryPath);
    const rejected = [];
    const notes = [];
    const picks = [];
    for (const source of sources) {
      const pick = await pickFromSource(source, gallery, { fetchImpl, rejected, notes });
      if (pick) picks.push(pick);
    }

    const rejectedText = rejected.length ? `\n\nRejected:\n${rejected.map(describeRejected).join('\n')}` : '';
    if (picks.length === 0) {
      log(`${notes.join('\n')}\nGallery unchanged.${rejectedText}`);
      return 0;
    }

    const today = now.toISOString().slice(0, 10);
    const placed = [];
    const toDelete = new Set();
    for (const pick of picks) {
      const files = variantFiles(pick.id);
      const entry = buildEntry({
        id: pick.id,
        page: pick.page,
        size: pick.stats,
        telescope: pick.source.telescope,
        license: pick.source.license,
        sourceUrl: pick.item.link,
        source: pick.source.id,
        today,
        publishedAt: pick.item.pubDate,
        focal: pick.stats.focal,
        files: { desktop: publicSrc(publicDir, outDir, files.desktop), mobile: publicSrc(publicDir, outDir, files.mobile) },
      });
      const result = rotate(gallery, entry, { today });
      gallery = result.gallery;
      result.filesToDelete.forEach((f) => toDelete.add(f));
      placed.push({ pick, entry, result });
    }

    const title = `Space images: ${placed
      .map(({ entry, result }) => `${entry.title} (${TELESCOPES[entry.telescope].label}) → ${result.slot ?? 'pool'}`)
      .join('; ')}`.replace(/\s+/g, ' ');

    const describe = (written) =>
      placed
        .map(({ pick, entry, result }, i) =>
          describePick({
            entry,
            telescopeLabel: TELESCOPES[entry.telescope].label,
            slot: result.slot,
            replaced: result.replaced,
            stats: pick.stats,
            written: written?.[i],
          })
        )
        .join('\n\n');
    const removed = placed.flatMap(({ result }) => result.removed);
    const extra = [notes.length ? `\n\n${notes.join('\n')}` : '', removed.length ? `\n\nPruned from the pool: ${removed.join(', ')}` : '', rejectedText].join('');

    if (dryRun) {
      log(`## ${title}\n\n${describe()}${extra}\n\n(dry run: nothing written)`);
      return 0;
    }

    const written = [];
    for (const { pick } of placed) written.push(await writeVariants(pick.buffer, outDir, pick.id, pick.stats.focal));
    await writeGallery(galleryPath, gallery);
    await deletePublicFiles(publicDir, [...toDelete]);
    const body = `## ${title}\n\n${describe(written)}${extra}\n\nLook at each image on desktop and on a phone before merging: merging deploys it.`;
    if (args.summary) await writeText(path.resolve(args.summary), `${body}\n`);
    if (env.GITHUB_OUTPUT) {
      // One line each: a newline in feed text must not forge another output.
      appendFileSync(env.GITHUB_OUTPUT, `changed=true\ntitle=${title}\n`);
    }
    log(body);
    return 0;
  } catch (err) {
    error(`Gallery update failed: ${err.message}`);
    return 1;
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run();
}
