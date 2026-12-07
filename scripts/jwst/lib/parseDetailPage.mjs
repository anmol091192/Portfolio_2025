import { stripHtml } from './caption.mjs';

/**
 * An ESA/Webb image detail page -> the facts the gallery needs (pure).
 * Written against the saved pages in scripts/jwst/__fixtures__/:
 *
 * - title: the <h1>.
 * - credit: the text of <div class="credit">, verbatim (the licence
 *   requires the credit line unaltered; a <br> stays a line break).
 * - description: the paragraphs between the <h1> and "Credit:".
 * - width / height: the original's "Size: W x H px" row.
 * - download: the JPEG/PNG to fetch. The page lists, among others,
 *   "Large JPEG" (the full-resolution original: often ~100 MB) and
 *   "Publication JPEG" (a few MB, several thousand px wide). The largest
 *   practical one is picked: Publication JPEG, then Large JPEG, then
 *   Screensize JPEG, then the biggest wallpaper; never a TIFF.
 * - downloads: every JPEG/PNG link, for the summary.
 *
 * Throws when the credit or the size is missing: without them the image
 * can't be used legally or checked, so the run should fail loudly.
 */
const PREFERENCE = [/^publication jpe?g$/i, /^large jpe?g$/i, /^screensize jpe?g$/i];

export const parseDetailPage = (html, pageUrl) => {
  const page = String(html ?? '');
  const h1 = page.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const credit = page.match(/<div class="credit">([\s\S]*?)<\/div>/i);
  const size = page.match(/Size:\s*<\/th>\s*<td[^>]*>\s*([\d,]+)\s*x\s*([\d,]+)\s*px/i);
  if (!credit) throw new Error(`${pageUrl}: no credit line found`);
  if (!size) throw new Error(`${pageUrl}: no image size found`);

  const start = h1 ? h1.index + h1[0].length : 0;
  const end = page.indexOf('<strong>Credit:</strong>', start);
  const body = page.slice(start, end > start ? end : undefined);
  const paragraphs = [...body.matchAll(/<p>([\s\S]*?)<\/p>/gi)]
    .map((m) => stripHtml(m[1]))
    .filter((t) => t && !t.startsWith('[Image Description'));

  const downloads = [...page.matchAll(/<a href="([^"]+\.(?:jpe?g|png))">([^<]+)<\/a>/gi)].map((m) => ({
    url: new URL(m[1], pageUrl).href,
    label: stripHtml(m[2]),
  }));
  const unique = [...new Map(downloads.map((d) => [d.url, d])).values()];
  const wallpaperWidth = (d) => Number(d.label.match(/^(\d+)x\d+/)?.[1] ?? 0);
  const preferred = PREFERENCE.map((re) => unique.find((d) => re.test(d.label))).find(Boolean);
  const widestWallpaper = [...unique].sort((a, b) => wallpaperWidth(b) - wallpaperWidth(a))[0];

  return {
    title: h1 ? stripHtml(h1[1]) : '',
    credit: stripHtml(credit[1]),
    description: paragraphs.join('\n\n'),
    width: Number(size[1].replace(/,/g, '')),
    height: Number(size[2].replace(/,/g, '')),
    download: preferred || widestWallpaper || null,
    downloads: unique,
  };
};
