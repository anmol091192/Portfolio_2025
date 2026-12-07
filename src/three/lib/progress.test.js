import { describe, expect, it } from 'vitest';
import { crossfadeWeight, damp, progressAt, scrollForProgress, stopProgress, stopSpans } from './progress';

// Three stops with weights 2/1/1 -> ranges home [0,.5) a [.5,.75) b [.75,1].
const JOURNEY = [
  { id: 'home', weight: 2 },
  { id: 'a', weight: 1 },
  { id: 'b', weight: 1 },
];
const VH = 800;
// Bottom-up DOM: b at the top, then a, then home (two screens), then a footer.
// The visitor lands on the launch pad at 2400 (home's second screen).
const LAYOUT = [
  { id: 'home', top: 1600, height: 1600, landingTop: 2400 },
  { id: 'a', top: 800, height: 800 },
  { id: 'b', top: 0, height: 800 },
];
const spans = stopSpans(LAYOUT, VH, JOURNEY);

describe('stopSpans', () => {
  it('measures each stop on the viewport centre line, in journey order', () => {
    expect(spans.map((s) => s.id)).toEqual(['home', 'a', 'b']);
    // Home starts where the visitor lands (centre of the launch pad), not at
    // the section bottom, so the footer below can never move p.
    expect(spans[0]).toMatchObject({ start: 2800, end: 1600 });
    expect(spans[1]).toMatchObject({ start: 1600, end: 800 });
    // The last stop ends at the highest reachable centre line (scrollY 0).
    expect(spans[2]).toMatchObject({ start: 800, end: 400 });
  });

  it('skips stops missing from the layout', () => {
    expect(stopSpans(LAYOUT.slice(0, 2), VH, JOURNEY).map((s) => s.id)).toEqual(['home', 'a']);
  });
});

describe('progressAt', () => {
  it('is 0 on the launch pad (bottom) and 1 at the top of the page', () => {
    expect(progressAt(2400, VH, spans, JOURNEY)).toBe(0);
    expect(progressAt(0, VH, spans, JOURNEY)).toBe(1);
  });

  it('inverts scroll: scrolling up moves forward', () => {
    expect(progressAt(1800, VH, spans, JOURNEY)).toBeGreaterThan(progressAt(2200, VH, spans, JOURNEY));
  });

  it('maps stop boundaries onto the weighted ranges', () => {
    // centre line at home's top (1600) -> scrollY 1200 -> start of a (0.5)
    expect(progressAt(1200, VH, spans, JOURNEY)).toBeCloseTo(0.5);
    expect(progressAt(400, VH, spans, JOURNEY)).toBeCloseTo(0.75);
  });

  it('clamps: the footer below the launch pad stays at 0', () => {
    expect(progressAt(3000, VH, spans, JOURNEY)).toBe(0);
    expect(progressAt(-50, VH, spans, JOURNEY)).toBe(1);
  });

  it('returns 0 without a layout', () => {
    expect(progressAt(100, VH, [], JOURNEY)).toBe(0);
  });
});

describe('scrollForProgress', () => {
  it('is the inverse of progressAt', () => {
    for (const p of [0, 0.1, 0.5, 0.6, 0.75, 0.9, 1]) {
      expect(progressAt(scrollForProgress(p, VH, spans, JOURNEY), VH, spans, JOURNEY)).toBeCloseTo(p, 5);
    }
  });

  it('clamps out-of-range p', () => {
    expect(scrollForProgress(-1, VH, spans, JOURNEY)).toBe(2400);
    expect(scrollForProgress(2, VH, spans, JOURNEY)).toBe(0);
  });
});

describe('stopProgress', () => {
  it('is 0..1 within a stop and clamps outside it', () => {
    expect(stopProgress(0.25, 'home', JOURNEY)).toBeCloseTo(0.5);
    expect(stopProgress(0.625, 'a', JOURNEY)).toBeCloseTo(0.5);
    expect(stopProgress(0.1, 'a', JOURNEY)).toBe(0);
    expect(stopProgress(0.9, 'a', JOURNEY)).toBe(1);
  });
});

describe('crossfadeWeight', () => {
  it('is 0 before the last 25% of a stop and 1 at the boundary', () => {
    expect(crossfadeWeight(0)).toBe(0);
    expect(crossfadeWeight(0.75)).toBe(0);
    expect(crossfadeWeight(1)).toBe(1);
  });

  it('rises monotonically', () => {
    let last = 0;
    for (let t = 0.75; t <= 1; t += 0.01) {
      const w = crossfadeWeight(t);
      expect(w).toBeGreaterThanOrEqual(last);
      last = w;
    }
  });
});

describe('damp', () => {
  it('converges on the target without overshooting', () => {
    let x = 0;
    for (let i = 0; i < 200; i += 1) {
      x = damp(x, 1, 6, 1 / 60);
      expect(x).toBeLessThanOrEqual(1);
    }
    expect(x).toBeCloseTo(1, 4);
  });

  it('is frame-rate independent', () => {
    let a = 0;
    for (let i = 0; i < 60; i += 1) a = damp(a, 1, 4, 1 / 60);
    let b = 0;
    for (let i = 0; i < 30; i += 1) b = damp(b, 1, 4, 1 / 30);
    expect(a).toBeCloseTo(b, 6);
  });

  it('snaps when a huge frame gap would otherwise overshoot', () => {
    expect(damp(0, 1, 6, 100)).toBe(1);
  });
});
