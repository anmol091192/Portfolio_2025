import { JOURNEY } from '../../journey/config';
import { progressToStop } from '../../journey/ranges';
import { crossfadeWeight, stopProgress } from './progress';
import { DESKTOP_MIN_WIDTH } from './placement';

/**
 * The ending (plan Phase 6), as pure numbers: the black hole at
 * Certificates, the Singularity at Contact and how the rocket falls into
 * them. The scenes only apply these values (the flash is journey/flash.js).
 *
 * Centres are screen fractions from the top left. They match the static CSS
 * scenes (journey.css .blackhole / .singularity__core), so the WebGL and
 * no-WebGL endings are framed the same. Below 1024px the layout stacks, so
 * the scene sits at the top of the screen, above the text.
 */
export const CENTERS = {
  blackHole: { desktop: { x: 0.26, y: 0.47 }, mobile: { x: 0.5, y: 0.2 } },
  singularity: { desktop: { x: 0.26, y: 0.49 }, mobile: { x: 0.5, y: 0.22 } },
};

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const modeFor = ({ width }) => (width >= DESKTOP_MIN_WIDTH ? 'desktop' : 'mobile');

/** Screen fraction (from the top left) -> GL pixels (origin bottom left). */
const toGl = ({ x, y }, { width, height }) => [x * width, (1 - y) * height];

/**
 * Black hole uniforms for Certificates' stop progress `sp`.
 * - center: GL pixels (origin bottom left), radius: the shadow's radius in
 *   CSS pixels. The radius starts at the static scene's size (its shadow is
 *   ~20vw across, at most ~300px) and keeps growing; over the last fifth it
 *   swells until the disk fills the frame for the hand-over.
 * - push: the camera's zoom into the background stars.
 * - scale: render resolution; the low tier draws at half resolution.
 * - detail: noise octaves switch (1 full, 0 fewer) for the low tier.
 */
export const blackHoleUniforms = (sp, viewport, tier = 'medium') => {
  const s = Number.isFinite(sp) ? clamp01(sp) : 0;
  const mode = modeFor(viewport);
  const base =
    mode === 'desktop'
      ? Math.min(0.098 * viewport.width, 152, 0.2 * viewport.height)
      : Math.min(0.16 * viewport.width, 0.1 * viewport.height);
  const fill = smooth(0.8, 1, s);
  return {
    center: toGl(CENTERS.blackHole[mode], viewport),
    radius: base * (1 + 0.5 * s + 4 * fill * fill),
    push: 1 + 0.6 * s,
    scale: tier === 'low' ? 0.5 : 1,
    detail: tier === 'low' ? 0 : 1,
  };
};

/** Singularity uniforms: centre (GL px) and the core glow's size (px). */
export const singularityUniforms = (viewport, tier = 'medium') => {
  const mode = modeFor(viewport);
  return {
    center: toGl(CENTERS.singularity[mode], viewport),
    size: mode === 'desktop' ? 0.09 * viewport.width : 0.25 * viewport.width,
    scale: tier === 'low' ? 0.5 : 1,
  };
};

/**
 * Opacity of each ending layer at journey progress p. The black hole fades
 * in over the photo through the stop before it (the same cross-fade as the
 * JWST photos), and the Singularity takes over in the last tenth of the
 * black hole stop, so it is fully there when the flash fires at the
 * boundary.
 */
export const endingWeights = (p, journey = JOURNEY) => {
  const stop = progressToStop(p, journey);
  const i = journey.indexOf(stop);
  const t = stopProgress(p, stop.id, journey);
  if (stop.scene === 'blackhole') return { blackHole: 1, singularity: smooth(0.9, 1, t) };
  if (stop.scene === 'singularity') return { blackHole: 0, singularity: 1 };
  if (journey[i + 1]?.scene === 'blackhole') return { blackHole: crossfadeWeight(t), singularity: 0 };
  return { blackHole: 0, singularity: 0 };
};

/**
 * The 3D rocket falling in (desktop anchors). Through the black hole stop it
 * is pulled toward the shadow, stretched along its axis and dimmed; through
 * the Singularity it keeps falling toward the light and shrinks into it.
 * Every value is continuous across the boundary, so scrolling back and
 * forth never makes it jump. Returns the anchor plus `stretch` (axis scale)
 * and `dim` (0 = full light).
 */
export const pullAnchor = (anchor, p, journey = JOURNEY) => {
  const stop = progressToStop(p, journey);
  const t = stopProgress(p, stop.id, journey);
  let toward = null;
  let amount = 0;
  let stretch = 1;
  let dim = 0;
  let size = 1;
  if (stop.scene === 'blackhole') {
    const e = t ** 1.5;
    toward = CENTERS.blackHole.desktop;
    amount = 0.35 * e;
    stretch = 1 + 0.25 * e;
    dim = 0.65 * e;
    size = 1 - 0.2 * e;
  } else if (stop.scene === 'singularity') {
    const back = 1 - smooth(0, 0.3, t);
    const from = CENTERS.blackHole.desktop;
    const to = CENTERS.singularity.desktop;
    toward = { x: to.x + (from.x - to.x) * back, y: to.y + (from.y - to.y) * back };
    amount = 0.35 + 0.45 * t;
    stretch = 1 + 0.25 * back;
    dim = 0.65 * back;
    size = 0.8 * (1 - 0.7 * t);
  }
  if (!toward) return { ...anchor, stretch, dim };
  return {
    ...anchor,
    x: anchor.x + (toward.x - anchor.x) * amount,
    y: anchor.y + (toward.y - anchor.y) * amount,
    h: anchor.h * size,
    stretch,
    dim,
  };
};
