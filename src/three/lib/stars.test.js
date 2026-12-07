import { describe, expect, it } from 'vitest';
import { mulberry32, starPositions, visibleStars } from './stars';

describe('starPositions', () => {
  it('is deterministic for a seed (stable screenshots)', () => {
    expect(starPositions(10, 7, -50)).toEqual(starPositions(10, 7, -50));
    expect(starPositions(10, 7, -50)).not.toEqual(starPositions(10, 8, -50));
  });

  it('returns xyz triples at the layer depth', () => {
    const pos = starPositions(100, 1, -40, { spread: 30, depthJitter: 2 });
    expect(pos).toHaveLength(300);
    for (let i = 0; i < 300; i += 3) {
      expect(Math.abs(pos[i])).toBeLessThanOrEqual(30);
      expect(pos[i + 2]).toBeGreaterThanOrEqual(-42);
      expect(pos[i + 2]).toBeLessThanOrEqual(-38);
    }
  });

  it('mulberry32 stays in [0, 1)', () => {
    const r = mulberry32(3);
    for (let i = 0; i < 1000; i += 1) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('visibleStars', () => {
  it('starts sparse at Earth and is full in deep space', () => {
    expect(visibleStars(1000, 0)).toBe(150);
    expect(visibleStars(1000, 0.6)).toBe(1000);
    expect(visibleStars(1000, 1)).toBe(1000);
  });

  it('never decreases with progress', () => {
    let last = 0;
    for (let p = 0; p <= 1; p += 0.05) {
      const n = visibleStars(1000, p);
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
  });
});
