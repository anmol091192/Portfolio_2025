import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { blankEdgeShare, imageStats } from './filter.mjs';
import { MOBILE_MAX_WIDTH, TEXTURE_MAX, cropBox, desktopWindow } from './quality.mjs';

/**
 * The only module that touches the outside world: HTTP, image processing
 * and files. Everything here is thin; the decisions live in the pure
 * modules beside it.
 */

const HEADERS = { 'user-agent': 'space-gallery-updater/1.0' };
// Webb originals can be enormous (34 000 px wide); libvips shrinks JPEGs on
// load when resizing, so lifting the pixel guard is safe here.
const open = (buffer) => sharp(buffer, { limitInputPixels: false });

// A stalled server must fail the run, not hang it until the CI job is
// killed. The ESA CDN has been measured at ~80 KB/s, so an image (a
// Publication JPEG is often 5–30 MB) gets far longer than a page. The
// timeout covers the body too, and the error names the URL either way.
export const PAGE_TIMEOUT_MS = 60_000;
export const DOWNLOAD_TIMEOUT_MS = 600_000;

const get = async (url, fetchImpl, timeoutMs, read) => {
  try {
    const res = await fetchImpl(url, { headers: HEADERS, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await read(res);
  } catch (err) {
    throw new Error(`could not fetch ${url}: ${err.message}`);
  }
};

export const fetchText = (url, fetchImpl = fetch) => get(url, fetchImpl, PAGE_TIMEOUT_MS, (res) => res.text());

export const fetchBuffer = (url, fetchImpl = fetch) =>
  get(url, fetchImpl, DOWNLOAD_TIMEOUT_MS, async (res) => Buffer.from(await res.arrayBuffer()));

/** The raw pixels of a rectangle of a raw RGB(A) buffer. */
const region = (data, info, box) => {
  const out = Buffer.alloc(box.width * box.height * info.channels);
  for (let y = 0; y < box.height; y += 1) {
    const from = ((box.top + y) * info.width + box.left) * info.channels;
    data.copy(out, y * box.width * info.channels, from, from + box.width * info.channels);
  }
  return out;
};

/**
 * Pixel size, luminance, colourfulness and blank edges (from a 512px
 * thumbnail), a focal point, and the colourfulness of the desktop window
 * (what shows beside the rocket, quality.desktopWindow). The focal point
 * comes from sharp's attention strategy (the most salient region); it
 * falls back to the centre.
 */
export const analyse = async (buffer) => {
  const { width, height } = await open(buffer).metadata();
  const { data, info } = await open(buffer)
    .resize(512, 512, { fit: 'inside' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const stats = { ...imageStats(data, info.channels), blankEdges: blankEdgeShare(data, info.width, info.height, info.channels) };

  // Attention crop on the decoded thumbnail itself: on a JPEG or WebP sharp
  // reports attentionX/Y in its internal shrink-on-load scale, which isn't
  // exposed, so only a raw input gives coordinates that can be mapped back.
  let focal = { x: 0.5, y: 0.5 };
  const side = Math.min(info.width, info.height);
  const { info: crop } = await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .resize(side, side, { fit: 'cover', position: sharp.strategy.attention })
    .toBuffer({ resolveWithObject: true });
  if (Number.isFinite(crop.attentionX) && Number.isFinite(crop.attentionY)) {
    const round = (v) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;
    focal = { x: round(crop.attentionX / info.width), y: round(crop.attentionY / info.height) };
  }
  const windowColourfulness = imageStats(region(data, info, desktopWindow(info.width, info.height, focal)), info.channels).colourfulness;
  return { width, height, ...stats, focal, windowColourfulness };
};

/** Public URL path of a file written under outDir (e.g. /assets/images/gallery/x.webp). */
export const publicSrc = (publicDir, outDir, file) =>
  `/${path.relative(publicDir, path.join(outDir, file)).split(path.sep).join('/')}`;

export const variantFiles = (id) => ({ desktop: `${id}.webp`, mobile: `${id}-portrait.webp` });

const WEBP = { quality: 80, smartSubsample: true };

/**
 * Writes the two files quality.mjs measures, WebP q80:
 * - <id>.webp: the whole image inside 2048×2048 (desktop, and the 3D
 *   backdrop's texture everywhere);
 * - <id>-portrait.webp: a 9:16 crop around the focal point, ≤1080 wide,
 *   cut from the full-size download (portrait screens, static page).
 * Returns each file's pixel size and bytes.
 */
export const writeVariants = async (buffer, outDir, id, focal = { x: 0.5, y: 0.5 }) => {
  await mkdir(outDir, { recursive: true });
  const files = variantFiles(id);
  const { width, height } = await open(buffer).metadata();
  const desktop = await open(buffer)
    .resize({ width: TEXTURE_MAX, height: TEXTURE_MAX, fit: 'inside', withoutEnlargement: true })
    .webp(WEBP)
    .toFile(path.join(outDir, files.desktop));
  const crop = cropBox(width, height, focal);
  const mobile = await open(buffer)
    .extract(crop)
    .resize({ width: MOBILE_MAX_WIDTH, withoutEnlargement: true })
    .webp(WEBP)
    .toFile(path.join(outDir, files.mobile));
  return {
    desktop: { width: desktop.width, height: desktop.height, bytes: desktop.size },
    mobile: { width: mobile.width, height: mobile.height, bytes: mobile.size },
  };
};

export const readGallery = async (file) => JSON.parse(await readFile(file, 'utf8'));

export const writeGallery = async (file, gallery) => writeFile(file, `${JSON.stringify(gallery, null, 2)}\n`);

/** Deletes public files by src, refusing anything outside publicDir/assets/images. */
export const deletePublicFiles = async (publicDir, srcs) => {
  const root = path.resolve(publicDir, 'assets/images') + path.sep;
  for (const src of srcs) {
    const file = path.resolve(publicDir, `.${src}`);
    if (!file.startsWith(root)) throw new Error(`refusing to delete ${src}: outside assets/images`);
    await rm(file, { force: true });
  }
};

export const writeText = (file, text) => writeFile(file, text);
