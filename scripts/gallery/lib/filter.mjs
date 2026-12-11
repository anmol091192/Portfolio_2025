import { qualityReasons } from './quality.mjs';

/**
 * Suitability and scoring (pure). An image must be a real photograph, look
 * sharp on every layout once cropped to the screen (quality.mjs), and be
 * dark enough to carry text on top of it.
 */
export const RULES = {
  maxLuminance: 0.35,
  // Share of the border that may be empty mosaic (pure black): a cover crop
  // shows the edges, so jagged no-data notches would sit on screen. Roman's
  // uncropped mosaics measure ~0.3; the darkest seed (HH 211) 0.016.
  maxBlankEdges: 0.05,
  // Colourfulness of the desktop window (quality.desktopWindow). Measured:
  // the seed images 0.10–0.20, Roman's Orion 0.07 and Fornax A 0.03, whose
  // interesting parts sit under the text.
  minWindowColour: 0.08,
};

// Not a photograph of the sky, or not the clean version of one.
const VARIANT =
  /\b(annotated|annotation|compass|scale[\s-]?bar|comparison|side[\s-]by[\s-]side|artist(?:[’']s)?|illustration|infographic|diagram|chart|banner|logo|poster)\b/i;

/**
 * Why a candidate is unsuitable ([] = suitable). `candidate` is
 * { id, title, width, height, luminance? }; luminance is checked only once
 * known (after the download), so the same function serves as the cheap
 * pre-filter on the page's metadata and as the final check on the file.
 */
export const rejectReasons = ({ id = '', title = '', width, height, luminance, blankEdges, windowColourfulness }, rules = RULES) => {
  const reasons = [];
  if (!(width > 0 && height > 0)) reasons.push('unknown pixel size');
  else reasons.push(...qualityReasons(width, height));
  const variant = `${id} ${title}`.match(VARIANT);
  if (variant) reasons.push(`not a clean photograph (${variant[1].toLowerCase()})`);
  if (luminance !== undefined && luminance > rules.maxLuminance) {
    reasons.push(`too bright: mean luminance ${luminance.toFixed(2)} (> ${rules.maxLuminance})`);
  }
  if (blankEdges !== undefined && blankEdges > rules.maxBlankEdges) {
    reasons.push(`empty (no-data) areas along the edges: ${Math.round(blankEdges * 100)}% of the border`);
  }
  if (windowColourfulness !== undefined && windowColourfulness < rules.minWindowColour) {
    reasons.push(
      `dull on the rocket’s side of a desktop screen: colourfulness ${windowColourfulness.toFixed(2)} (< ${rules.minWindowColour})`
    );
  }
  return reasons;
};

/**
 * Share (0..1) of the outer band (`band` of each side) that is pure black,
 * i.e. empty mosaic rather than dark sky: real sky has noise and faint
 * stars, a no-data area is exactly zero (≤ 3 after JPEG and resizing).
 */
export const blankEdgeShare = (pixels, width, height, channels = 3, band = 0.05) => {
  const bx = Math.max(1, Math.round(width * band));
  const by = Math.max(1, Math.round(height * band));
  let border = 0;
  let blank = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (x >= bx && x < width - bx && y >= by && y < height - by) continue;
      const i = (y * width + x) * channels;
      border += 1;
      if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) <= 3) blank += 1;
    }
  }
  return border ? blank / border : 0;
};

/**
 * Mean luminance (0..1, Rec. 709 weights on sRGB values) and
 * colourfulness (Hasler & Süsstrunk, scaled to roughly 0..1) of raw
 * interleaved pixels. io.mjs feeds a small thumbnail.
 */
export const imageStats = (pixels, channels = 3) => {
  let n = 0;
  let lum = 0;
  let rgSum = 0;
  let ybSum = 0;
  let rgSq = 0;
  let ybSq = 0;
  for (let i = 0; i + 2 < pixels.length; i += channels) {
    const r = pixels[i] / 255;
    const g = pixels[i + 1] / 255;
    const b = pixels[i + 2] / 255;
    lum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const rg = r - g;
    const yb = 0.5 * (r + g) - b;
    rgSum += rg;
    ybSum += yb;
    rgSq += rg * rg;
    ybSq += yb * yb;
    n += 1;
  }
  if (n === 0) return { luminance: 0, colourfulness: 0 };
  const rgMean = rgSum / n;
  const ybMean = ybSum / n;
  const rgVar = Math.max(0, rgSq / n - rgMean * rgMean);
  const ybVar = Math.max(0, ybSq / n - ybMean * ybMean);
  return {
    luminance: lum / n,
    colourfulness: Math.sqrt(rgVar + ybVar) + 0.3 * Math.sqrt(rgMean * rgMean + ybMean * ybMean),
  };
};

/**
 * The suitable candidate that is most colourful where it shows (the desktop
 * window), falling back to the whole image's colourfulness; or null.
 */
const score = (c) => c.windowColourfulness ?? c.colourfulness;
export const pickBest = (candidates) =>
  candidates
    .filter((c) => rejectReasons(c).length === 0)
    .sort((a, b) => score(b) - score(a))[0] ?? null;
