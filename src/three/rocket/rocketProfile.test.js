import { describe, expect, it } from 'vitest';
import { profileSlice, radiusAtSvg, rocketProfile, SVG_HEIGHT } from './rocketProfile';

describe('rocketProfile', () => {
  const profile = rocketProfile();

  it('starts at the nose tip with radius 0', () => {
    expect(profile[0]).toEqual({ r: 0, y: 0 });
  });

  it('runs monotonically down from the tip', () => {
    for (let i = 1; i < profile.length; i += 1) expect(profile[i].y).toBeGreaterThan(profile[i - 1].y);
  });

  it('is widest (52 of 200) from y ≈ 180 down the straight body', () => {
    const max = Math.max(...profile.map((p) => p.r));
    expect(max).toBeCloseTo(52 / SVG_HEIGHT, 6);
    const first = profile.find((p) => Math.abs(p.r - max) < 1e-9);
    expect(first.y * SVG_HEIGHT).toBeCloseTo(180, 0);
  });

  it('is normalised to the full rocket height (hull ends at 424 of 470)', () => {
    expect(profile[profile.length - 1].y).toBeCloseTo(424 / 470, 6);
    expect(profile.every((p) => p.y <= 1 && p.r < 0.5)).toBe(true);
  });

  it('slices exactly at the nose joint', () => {
    const nose = profileSlice(0, 80);
    expect(nose[0].y).toBe(0);
    expect(nose[nose.length - 1]).toEqual({ r: radiusAtSvg(80), y: 80 });
    expect(radiusAtSvg(80)).toBeGreaterThan(30);
    expect(radiusAtSvg(80)).toBeLessThan(52);
  });
});
