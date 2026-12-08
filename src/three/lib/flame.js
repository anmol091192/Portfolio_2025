import { JOURNEY } from '../../journey/config';
import { progressToStop } from '../../journey/ranges';
import { stopProgress } from './progress';

/**
 * The engine flame (pure). Four looks, blended continuously along the
 * journey so it never pops:
 * cold on the pad (no flame until ignition) -> lift-off (long, white-orange, bright)
 * -> deep space (thinner blue plume) -> stretched toward the black hole.
 * length/width are in rocket-box units; colours are linear 0..1 RGB.
 */
export const FLAMES = {
  cold: { length: 0, width: 0.04, intensity: 0, flicker: 1, core: [1, 0.96, 0.88], edge: [1, 0.77, 0.42] },
  liftoff: { length: 0.36, width: 0.09, intensity: 1.6, flicker: 0.6, core: [1, 0.97, 0.9], edge: [0.94, 0.45, 0.23] },
  deep: { length: 0.3, width: 0.06, intensity: 1.1, flicker: 0.3, core: [0.9, 0.95, 1], edge: [0.3, 0.55, 1] },
  stretched: { length: 0.5, width: 0.04, intensity: 1.3, flicker: 0.2, core: [1, 0.95, 0.85], edge: [1, 0.62, 0.3] },
  fading: { length: 0.16, width: 0.035, intensity: 0.5, flicker: 0.2, core: [1, 0.95, 0.9], edge: [1, 0.81, 0.54] },
};

const mix = (a, b, t) => {
  const out = {};
  for (const k of Object.keys(a)) {
    out[k] = Array.isArray(a[k]) ? a[k].map((v, i) => v + (b[k][i] - v) * t) : a[k] + (b[k] - a[k]) * t;
  }
  return out;
};
const ramp = (x, from, to) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Flame for a stop and the progress within it. */
export const flameState = (stopId, sp, journey = JOURNEY) => {
  const scene = journey.find((s) => s.id === stopId)?.scene;
  if (stopId === 'home') {
    // Ignition follows the take-off window (liftoff.js TAKEOFF): the plume
    // lights from cold and reaches full lift-off about a fifth of the way in.
    if (sp < 2 / 3) return mix(FLAMES.cold, FLAMES.liftoff, ramp(sp, 0.05, 0.22));
    return mix(FLAMES.liftoff, FLAMES.deep, ramp(sp, 2 / 3, 1));
  }
  if (scene === 'blackhole') return mix(FLAMES.deep, FLAMES.stretched, ramp(sp, 0, 1));
  if (scene === 'singularity') return mix(FLAMES.stretched, FLAMES.fading, ramp(sp, 0, 0.6));
  return { ...FLAMES.deep };
};

/** Flame at journey progress p. */
export const flameAt = (p, journey = JOURNEY) => {
  const stop = progressToStop(p, journey);
  return flameState(stop.id, stopProgress(p, stop.id, journey), journey);
};

/**
 * How lit the engine is, 0..1: 0 when cold (draw nothing, not even the glow),
 * 1 for any burning plume. Lets the glow fade in at ignition instead of
 * popping on.
 */
export const ignition = (s) => Math.min(1, Math.max(0, s.intensity / 0.4));
