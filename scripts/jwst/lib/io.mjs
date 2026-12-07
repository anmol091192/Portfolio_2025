import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { imageStats } from './filter.mjs';

/**
 * The only module that touches the outside world: HTTP, image processing
 * and files. Everything here is thin; the decisions live in the pure
 * modules beside it.
 */

const HEADERS = { 'user-agent': 'jwst-gallery-updater/1.0' };
// Webb originals can be enormous (34 000 px wide); libvips shrinks JPEGs on
// load when resizing, so lifting the pixel guard is safe here.
const open = (buffer) => sharp(buffer, { limitInputPixels: false });

const get = async (url, fetchImpl) => {
  let res;
  try {
    res = await fetchImpl(url, { headers: HEADERS });
  } catch (err) {
    throw new Error(`could not fetch ${url}: ${err.message}`);
  }
  if (!res.ok) throw new Error(`could not fetch ${url}: HTTP ${res.status}`);
  return res;
};

export const fetchText = async (url, fetchImpl = fetch) => (await get(url, fetchImpl)).text();

export const fetchBuffer = async (url, fetchImpl = fetch) => Buffer.from(await (await get(url, fetchImpl)).arrayBuffer());

/**
 * Pixel size, luminance and colourfulness (from a 256px thumbnail) and a
 * focal point. The focal point comes from sharp's attention strategy (the
 * most salient region); it falls back to the centre.
 */
export const analyse = async (buffer) => {
  const { width, height } = await open(buffer).metadata();
  const { data, info } = await open(buffer)
    .resize(256, 256, { fit: 'inside' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const stats = imageStats(data, info.channels);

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
  return { width, height, ...stats, focal };
};

/** Public URL path of a file written under outDir (e.g. /assets/images/jwst/x.webp). */
export const publicSrc = (publicDir, outDir, file) =>
  `/${path.relative(publicDir, path.join(outDir, file)).split(path.sep).join('/')}`;

export const variantFiles = (id) => ({ desktop: `${id}-1920.webp`, mobile: `${id}-960.webp` });

/** Writes <id>-1920.webp (desktop) and <id>-960.webp (mobile), WebP q78. */
export const writeVariants = async (buffer, outDir, id) => {
  await mkdir(outDir, { recursive: true });
  const files = variantFiles(id);
  for (const [width, file] of [
    [1920, files.desktop],
    [960, files.mobile],
  ]) {
    await open(buffer).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(outDir, file));
  }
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
