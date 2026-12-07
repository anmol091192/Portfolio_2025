import { JOURNEY } from '../../journey/config';
import { stopRange } from '../../journey/ranges';

/**
 * Journey progress maths (pure). p = 0 on the launch pad, p = 1 at the top
 * of the page. The DOM is bottom-up, so scrolling *up* moves forward.
 *
 * Positions are measured on the viewport's centre line (scrollY + vh / 2):
 * a stop is "current" while the centre line is inside its section, which
 * agrees with the rail's most-visible-section rule.
 *
 * Two ends need care:
 * - Home starts where the visitor lands (the launch pad), not at the
 *   section bottom, so the footer below it can never move p. The old gauge
 *   had exactly this bug: it counted the footer as part of the journey.
 * - The last stop ends at the highest centre line the page can reach
 *   (scrollY 0), so p really reaches 1.
 */

const clamp01 = (x) => Math.min(1, Math.max(0, x));

/**
 * Per-stop spans on the centre line, in journey order: { id, start, end }
 * with start > end (start is the lower edge, where the stop begins).
 * `layout` entries are document-relative { id, top, height, landingTop? }.
 */
export const stopSpans = (layout, vh, journey = JOURNEY) => {
  const byId = new Map(layout.map((l) => [l.id, l]));
  const present = journey.filter((s) => byId.has(s.id));
  return present.map((stop, i) => {
    const box = byId.get(stop.id);
    let start = box.top + box.height;
    if (box.landingTop !== undefined) start = Math.min(start, box.landingTop + vh / 2);
    let end = box.top;
    if (i === present.length - 1) end = Math.max(end, vh / 2);
    return { id: stop.id, start, end };
  });
};

/** Journey progress for a scroll position. */
export const progressAt = (scrollY, vh, spans, journey = JOURNEY) => {
  if (spans.length === 0) return 0;
  const c = scrollY + vh / 2;
  if (c >= spans[0].start) return 0;
  const last = spans[spans.length - 1];
  if (c <= last.end) return 1;
  for (const span of spans) {
    if (c <= span.start && c > span.end) {
      const local = (span.start - c) / (span.start - span.end);
      const [a, b] = stopRange(span.id, journey);
      return a + local * (b - a);
    }
  }
  return 0;
};

/** The scrollY that gives journey progress p (inverse of progressAt). */
export const scrollForProgress = (p, vh, spans, journey = JOURNEY) => {
  if (spans.length === 0) return 0;
  const target = clamp01(p);
  for (let i = spans.length - 1; i >= 0; i -= 1) {
    const span = spans[i];
    const [a, b] = stopRange(span.id, journey);
    if (target >= a || i === 0) {
      const local = b === a ? 0 : clamp01((target - a) / (b - a));
      const c = span.start - local * (span.start - span.end);
      return Math.max(0, c - vh / 2);
    }
  }
  return 0;
};

/** 0..1 progress within one stop for journey progress p (clamped). */
export const stopProgress = (p, id, journey = JOURNEY) => {
  const [a, b] = stopRange(id, journey);
  return clamp01((p - a) / (b - a));
};

/**
 * Weight of the *next* stop's scenery as a stop ends: 0 until the last
 * `span` of the stop, then a smoothstep up to 1 at the boundary, so the
 * image cross-fades without a visible start or stop.
 */
export const crossfadeWeight = (t, span = 0.25) => {
  const x = clamp01((t - (1 - span)) / span);
  return x * x * (3 - 2 * x);
};

/**
 * Frame-rate-independent exponential smoothing (same formula as
 * THREE.MathUtils.damp, kept here so this module needs no three.js). It
 * approaches the target and never passes it.
 */
export const damp = (current, target, lambda, dt) => {
  const next = current + (target - current) * (1 - Math.exp(-lambda * dt));
  return Math.abs(target - next) < 1e-5 ? target : next;
};
