/**
 * AK-01's hull silhouette, from the approved SVG (RocketSvg.jsx: viewBox 200
 * wide, centre x = 100, nose tip at y = 0, hull bottom at y = 424, engine to
 * y = 470). Returned normalised so the full rocket (to the engine bottom) is
 * 1 unit tall: { r, y } with y running down from the tip.
 *
 * Hull path, right half: cubic (100,0) (142,58) (152,120) (152,180), straight
 * to (152,410), quadratic via (152,422) to (140,424).
 */
export const SVG_HEIGHT = 470;
export const NOSE_END = 80; // the orange nose cone ends here (svg y)

const cubic = (p0, p1, p2, p3, t) => {
  const s = 1 - t;
  return s * s * s * p0 + 3 * s * s * t * p1 + 3 * s * t * t * p2 + t * t * t * p3;
};
const quad = (p0, p1, p2, t) => (1 - t) * (1 - t) * p0 + 2 * (1 - t) * t * p1 + t * t * p2;

/** Profile in svg units: [{ r, y }], tip first. */
export const hullProfileSvg = (steps = 24) => {
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    pts.push({ r: cubic(100, 142, 152, 152, t) - 100, y: cubic(0, 58, 120, 180, t) });
  }
  pts.push({ r: 52, y: 410 });
  for (let i = 1; i <= 6; i += 1) {
    const t = i / 6;
    pts.push({ r: quad(152, 152, 140, t) - 100, y: quad(410, 422, 424, t) });
  }
  return pts;
};

/** Radius at an svg y on the hull (linear between samples). */
export const radiusAtSvg = (y, profile = hullProfileSvg()) => {
  if (y <= profile[0].y) return profile[0].r;
  for (let i = 1; i < profile.length; i += 1) {
    const a = profile[i - 1];
    const b = profile[i];
    if (y <= b.y) return a.r + ((y - a.y) / (b.y - a.y || 1)) * (b.r - a.r);
  }
  return profile[profile.length - 1].r;
};

/** Normalised profile (full rocket height = 1). */
export const rocketProfile = (steps) =>
  hullProfileSvg(steps).map((p) => ({ r: p.r / SVG_HEIGHT, y: p.y / SVG_HEIGHT }));

/** The part of the profile between two svg ys, with exact end points. */
export const profileSlice = (fromY, toY, profile = hullProfileSvg()) => {
  const inner = profile.filter((p) => p.y > fromY && p.y < toY);
  return [{ r: radiusAtSvg(fromY, profile), y: fromY }, ...inner, { r: radiusAtSvg(toY, profile), y: toY }];
};

// The rocket box (hull plus flame, as in RocketSvg's 700-unit viewBox) is
// 1 unit tall with the nose at its top edge: the model's scale and offset
// in it, and where the nozzle sits. Shared by the journey rig and the game.
export const MODEL_SCALE = SVG_HEIGHT / 700;
export const MODEL_OFFSET = (350 - 235) / 700;
export const NOZZLE_Y = (350 - 468) / 700;
