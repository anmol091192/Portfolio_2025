import { decodeEntities, stripHtml } from './caption.mjs';

/**
 * A science.nasa.gov image asset page -> the facts the gallery needs (pure).
 * Written against the saved Roman first-light pages in __fixtures__/:
 *
 * - title: the <h1>.
 * - credit: the block under the "Credit" label, verbatim.
 * - description: the og:description meta (the page's own summary).
 * - publishedAt: the article:published_time meta, as ISO.
 * - downloads: the "Downloads" list. Each entry reads like
 *   "25% Res, 11420 × 7102" with "jpg (54.2 MB)" beside it. Roman's lists
 *   run from 2000px previews to 45 000px, 1.2 GB originals.
 * - download: from the cropped set when there is one (Roman's mosaics have
 *   jagged black no-data borders that the cropped renditions trim away; the
 *   list runs uncropped first, then cropped from the first entry named
 *   "Cropped", later ones not always labelled), the smallest JPEG/PNG of at
 *   least 4000px on its long side and at most 150 MB (plenty for a 2048px
 *   file and a portrait crop), else the largest one within 150 MB.
 * - width / height: the chosen download's.
 *
 * Throws without a credit or a usable download: the image can't be used
 * legally or at all, so the run should fail loudly.
 */
const ENOUGH = 4000;
const MAX_MB = 150;

const metaContent = (page, property) => {
  const m = page.match(new RegExp(`<meta[^>]+property="${property}"[^>]+content="([^"]*)"`, 'i'));
  return m ? decodeEntities(m[1]) : '';
};

export const parseNasaPage = (html, pageUrl) => {
  const page = String(html ?? '');
  const h1 = page.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const credit = page.match(/>Credit<\/span>\s*<\/div>\s*<div[^>]*>([\s\S]*?)<\/div>/i);
  if (!credit) throw new Error(`${pageUrl}: no credit line found`);

  const start = page.indexOf('stma-downloads-wrapper');
  const list = start === -1 ? '' : page.slice(start);
  let inCroppedSet = false;
  const downloads = [...list.matchAll(/<li\b[\s\S]*?<\/li>/gi)]
    .map(([li]) => {
      const name = stripHtml(li.match(/stma-download-name">([\s\S]*?)<\/div>/i)?.[1] ?? '');
      const href = li.match(/<a href="([^"]+)"/i)?.[1];
      if (/cropped/i.test(name) || /cropped/i.test(href ?? '')) inCroppedSet = true;
      const size = name.match(/([\d,]+)\s*[×x]\s*([\d,]+)/);
      const mb = Number(li.match(/\(([\d.]+)\s*MB\)/i)?.[1] ?? NaN);
      if (!href || !size || !/\.(jpe?g|png)$/i.test(href)) return null;
      return {
        url: new URL(href, pageUrl).href,
        label: name,
        width: Number(size[1].replace(/,/g, '')),
        height: Number(size[2].replace(/,/g, '')),
        mb,
        cropped: inCroppedSet,
      };
    })
    .filter(Boolean);

  const practical = downloads.filter((d) => !(d.mb > MAX_MB));
  const long = (d) => Math.max(d.width, d.height);
  const choose = (pool) =>
    [...pool].filter((d) => long(d) >= ENOUGH).sort((a, b) => long(a) - long(b))[0] ??
    [...pool].sort((a, b) => long(b) - long(a))[0];
  const download = choose(practical.filter((d) => d.cropped)) ?? choose(practical);
  if (!download) throw new Error(`${pageUrl}: no JPEG/PNG download within ${MAX_MB} MB`);

  const published = new Date(metaContent(page, 'article:published_time'));
  return {
    title: h1 ? stripHtml(h1[1]).replace(/\s+/g, ' ').trim() : '',
    credit: stripHtml(credit[1]),
    description: metaContent(page, 'og:description'),
    publishedAt: Number.isNaN(published.getTime()) ? null : published.toISOString(),
    width: download.width,
    height: download.height,
    download,
    downloads,
  };
};
