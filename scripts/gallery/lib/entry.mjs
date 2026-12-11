import { makeCaption } from './caption.mjs';
import { fitReport, focalInCrop } from './quality.mjs';

/**
 * The gallery entry and the PR summary lines for one chosen image (pure).
 * Both CLIs (the weekly robot and add-image) build entries here, so a
 * hand-added image and a robot pick look exactly alike.
 */
export const buildEntry = ({ id, page, size, telescope, license, sourceUrl, source, today, publishedAt, focal, files }) => ({
  id,
  title: page.title,
  caption: makeCaption(page.description),
  credit: page.credit,
  license,
  sourceUrl,
  telescope,
  src: files.desktop,
  srcMobile: files.mobile,
  addedAt: today,
  publishedAt: publishedAt ?? null,
  focal,
  // size: the downloaded file's pixels, which the portrait crop is cut from.
  focalMobile: focalInCrop(size.width, size.height, focal),
  source,
});

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

/** "desktop 0.94×, …" with a mark on any layout over its limit. */
export const fitLine = (width, height) =>
  fitReport(width, height)
    .map((r) => `${r.id} ${r.upscale.toFixed(2)}×${r.ok ? '' : ` (over ${r.max.toFixed(2)}×)`}`)
    .join(', ');

/** The markdown block for one image in the PR body / console. */
export const describePick = ({ entry, telescopeLabel, slot, replaced, stats, written }) =>
  [
    `### ${entry.title} (${telescopeLabel}) → ${slot ?? 'the pool (every slot is pinned)'}`,
    '',
    `- Source: ${entry.sourceUrl}`,
    `- Credit: ${entry.credit.replace(/\n/g, ' / ')}`,
    `- Caption: ${entry.caption}`,
    `- Original: ${stats.width}×${stats.height}, luminance ${stats.luminance.toFixed(2)}, colourfulness ${stats.colourfulness.toFixed(2)} (${stats.windowColourfulness.toFixed(2)} on the rocket’s side)`,
    `- Enlargement per layout (lower is sharper): ${fitLine(stats.width, stats.height)}`,
    written
      ? `- Files: ${entry.src} (${written.desktop.width}×${written.desktop.height}, ${kb(written.desktop.bytes)}), ${entry.srcMobile} (${written.mobile.width}×${written.mobile.height}, ${kb(written.mobile.bytes)})`
      : null,
    replaced ? `- Replaces ${replaced} in the ${slot} slot (it stays in the pool)` : null,
  ]
    .filter((line) => line !== null)
    .join('\n');
