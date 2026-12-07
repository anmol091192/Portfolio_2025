/**
 * The lift-off timeline (pure), scrubbed by Home's stop progress. It runs
 * from 0.5 (the visitor starts scrolling past the pad) to 1.0 (About
 * arrives). Every value comes from progress alone, so scrolling back down
 * plays it in reverse and the rocket lands again.
 *
 * - flash: ignition flash (a short bump just after 0.5)
 * - flame: idle (0) -> lift-off (1)
 * - smoke: plume amount, billowing out then thinning
 * - shake: camera shake amplitude; only on the high tier, never with
 *   reduced motion
 * - armAngle: service arm swing (degrees), monotonic
 * - groundOffset: how far the ground and tower have fallen, in screen
 *   heights, monotonic
 * - skyMix: dusk sky (0) -> space (1); 0 on the pad, 1 at the end of Home
 * - streaks: speed streaks opacity, only during the climb
 */
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (x, a, b) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bump = (x, a, peak, b) => (x <= a || x >= b ? 0 : x < peak ? ramp(x, a, peak) : 1 - ramp(x, peak, b));

export const IGNITION = 0.5;
export const ARM_MAX = 75;

export const liftoff = (sp, { reducedMotion = false, tier = 'medium' } = {}) => {
  const s = Number.isFinite(sp) ? clamp01(sp) : 0;
  const shakeOn = tier === 'high' && !reducedMotion;
  return {
    flash: bump(s, IGNITION, 0.53, 0.6),
    flame: ramp(s, IGNITION, 0.6),
    smoke: ramp(s, IGNITION, 0.7) * (1 - ramp(s, 0.85, 1)),
    shake: shakeOn ? bump(s, 0.51, 0.56, 0.75) : 0,
    armAngle: ARM_MAX * ramp(s, IGNITION, 0.62),
    groundOffset: ramp(s, 0.55, 1) * 1.2,
    skyMix: ramp(s, IGNITION, 1),
    streaks: ramp(s, 0.65, 0.85) * (1 - ramp(s, 0.92, 1)),
  };
};

/**
 * Home's stop progress -> the timeline's clock. Home's progress runs from
 * the launch pad (0) to About (1), and the lift-off screen is centred at
 * 2/3 (placement.js LIFTOFF_AT); it starts sliding in from the top as soon
 * as the visitor scrolls. So the take-off plays over TAKEOFF.start..end:
 * ignition just after the first scroll, everything done by the time the
 * flight plan is centred, and the rocket is clear of the flight plan before
 * it slides down. liftoff() keeps its own 0.5..1 clock.
 */
export const TAKEOFF = { start: 0.05, end: 2 / 3 };

export const takeoffClock = (sp) => {
  const x = Number.isFinite(sp) ? (sp - TAKEOFF.start) / (TAKEOFF.end - TAKEOFF.start) : 0;
  return 0.5 + 0.5 * clamp01(x);
};

export const liftoffAt = (sp, opts) => liftoff(takeoffClock(sp), opts);
