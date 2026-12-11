#!/usr/bin/env node
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { parseDetailPage } from './lib/parseDetailPage.mjs';
import { parseNasaPage } from './lib/parseNasaPage.mjs';
import { rejectReasons } from './lib/filter.mjs';
import { rotate } from './lib/rotate.mjs';
import { pageSource } from './lib/sources.mjs';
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
  writeVariants,
} from './lib/io.mjs';

/**
 * Adds one hand-picked image to the gallery: for telescopes without a feed
 * the robot can read (Roman, for now) or a favourite the robot skipped.
 * The same quality checks as the robot apply; --force overrides them.
 *
 *   node scripts/gallery/add-image.mjs --url <image page> [--slot <slot>]
 *        [--pin] [--dry-run] [--force] [--gallery <json>] [--public <dir>]
 *
 * Pages: esawebb.org/images/<id>/, esahubble.org/images/<id>/ and
 * science.nasa.gov/asset/{webb,hubble,roman}/<name>/.
 * Exit 0: added (or already there). Exit 1: bad arguments, an unreadable
 * page, or an image that fails the checks.
 */
const PARSERS = { esa: parseDetailPage, nasa: parseNasaPage };

export const run = async ({
  argv = process.argv.slice(2),
  fetchImpl = fetch,
  now = new Date(),
  log = console.log,
  error = console.error,
} = {}) => {
  let args;
  try {
    args = parseArgs({
      args: argv,
      options: {
        url: { type: 'string' },
        slot: { type: 'string' },
        pin: { type: 'boolean', default: false },
        force: { type: 'boolean', default: false },
        'dry-run': { type: 'boolean', default: false },
        gallery: { type: 'string', default: 'src/data/spaceGallery.json' },
        public: { type: 'string', default: 'public' },
        out: { type: 'string' },
      },
    }).values;
    if (!args.url) throw new Error('--url <image page> is required');
  } catch (err) {
    error(`add-image: ${err.message}`);
    return 1;
  }
  const galleryPath = path.resolve(args.gallery);
  const publicDir = path.resolve(args.public);
  const outDir = path.resolve(args.out ?? path.join(publicDir, 'assets/images/gallery'));

  try {
    const source = pageSource(args.url);
    const gallery = await readGallery(galleryPath);
    if (gallery.images.some((img) => img.id === source.id)) {
      log(`${source.id} is already in the gallery; nothing to do.`);
      return 0;
    }
    const page = PARSERS[source.parser](await fetchText(args.url, fetchImpl), args.url);
    if (!page.download) throw new Error(`${args.url}: no JPEG/PNG download on the page`);
    const buffer = await fetchBuffer(page.download.url, fetchImpl);
    const stats = await analyse(buffer);
    const reasons = rejectReasons({ id: source.id, title: page.title, ...stats });
    if (reasons.length && !args.force) {
      error(`add-image: ${source.id} “${page.title}” doesn't meet the gallery's checks:\n- ${reasons.join('\n- ')}\n(--force adds it anyway)`);
      return 1;
    }

    const files = variantFiles(source.id);
    const today = now.toISOString().slice(0, 10);
    const entry = buildEntry({
      id: source.id,
      page,
      size: stats,
      telescope: source.telescope,
      license: source.license,
      sourceUrl: args.url,
      source: 'manual',
      today,
      publishedAt: page.publishedAt,
      focal: stats.focal,
      files: { desktop: publicSrc(publicDir, outDir, files.desktop), mobile: publicSrc(publicDir, outDir, files.mobile) },
    });
    const result = rotate(gallery, entry, { today, slot: args.slot, pin: args.pin });
    const describe = (written) =>
      describePick({ entry, telescopeLabel: TELESCOPES[entry.telescope].label, slot: result.slot, replaced: result.replaced, stats, written }) +
      (reasons.length ? `\n- Added with --force despite: ${reasons.join('; ')}` : '') +
      (result.removed.length ? `\n- Pruned from the pool: ${result.removed.join(', ')}` : '');

    if (args['dry-run']) {
      log(`${describe()}\n\n(dry run: nothing written)`);
      return 0;
    }
    const written = await writeVariants(buffer, outDir, source.id, stats.focal);
    await writeGallery(galleryPath, result.gallery);
    await deletePublicFiles(publicDir, result.filesToDelete);
    log(describe(written));
    return 0;
  } catch (err) {
    error(`add-image failed: ${err.message}`);
    return 1;
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run();
}
