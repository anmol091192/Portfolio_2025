/**
 * Suitability and scoring (pure). An image must work as a full-screen
 * desktop backdrop with text on top of it.
 */
export const RULES = {
  minWidth: 1920,
  minAspect: 1.2,
  maxAspect: 2.4,
  maxLuminance: 0.35,
};

const VARIANT = /\b(annotated|annotation|compass|scale[\s-]?bar|comparison|side[\s-]by[\s-]side)\b/i;

/**
 * Why a candidate is unsuitable ([] = suitable). `candidate` is
 * { id, title, width, height, luminance? }; luminance is checked only once
 * known (after the download), so the same function serves as the cheap
 * pre-filter on the page's metadata.
 */
export const rejectReasons = ({ id = '', title = '', width, height, luminance }, rules = RULES) => {
  const reasons = [];
  if (!(width >= rules.minWidth)) reasons.push(`too small: ${width}px wide (< ${rules.minWidth})`);
  const aspect = width / height;
  if (!(aspect >= rules.minAspect && aspect <= rules.maxAspect)) {
    reasons.push(`aspect ${Number.isFinite(aspect) ? aspect.toFixed(2) : '?'} outside ${rules.minAspect}–${rules.maxAspect}`);
  }
  const variant = `${id} ${title}`.match(VARIANT);
  if (variant) reasons.push(`variant image (${variant[1].toLowerCase()})`);
  if (luminance !== undefined && luminance > rules.maxLuminance) {
    reasons.push(`too bright: mean luminance ${luminance.toFixed(2)} (> ${rules.maxLuminance})`);
  }
  return reasons;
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

/** The suitable candidate with the highest colourfulness, or null. */
export const pickBest = (candidates) =>
  candidates
    .filter((c) => rejectReasons(c).length === 0)
    .sort((a, b) => b.colourfulness - a.colourfulness)[0] ?? null;
