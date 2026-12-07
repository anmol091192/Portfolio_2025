import { describe, expect, it } from 'vitest';
import { pickTier, tierSettings, fpsSampler } from './quality';

describe('pickTier', () => {
  it.each([
    // cores, memory, width, fps -> tier
    [8, 8, 1440, undefined, 'high'],
    [12, 16, 1920, 60, 'high'],
    [8, undefined, 1440, undefined, 'high'], // Safari has no deviceMemory
    [8, 4, 1440, undefined, 'medium'],
    [4, 8, 1440, undefined, 'medium'],
    [4, undefined, 1280, undefined, 'medium'],
    [8, 8, 390, undefined, 'medium'], // phones never get high
    [4, 4, 390, undefined, 'low'],
    [2, 8, 1440, undefined, 'low'],
    [8, 2, 1440, undefined, 'low'],
    [undefined, undefined, 1280, undefined, 'medium'],
    [12, 16, 1920, 20, 'low'], // a slow measured fps always wins
    [12, 16, 1920, 40, 'medium'],
  ])('cores %s, memory %s, width %s, fps %s -> %s', (cores, memory, width, fps, tier) => {
    expect(pickTier({ cores, memory, width, fps })).toBe(tier);
  });
});

describe('tierSettings', () => {
  it('halves the particles and drops effects on low', () => {
    expect(tierSettings('low')).toMatchObject({ particleScale: 0.5, postprocessing: false, blackHoleScale: 0.5 });
    expect(tierSettings('high')).toMatchObject({ particleScale: 1, postprocessing: true, blur: true });
  });

  it('falls back to medium for an unknown tier', () => {
    expect(tierSettings('nope')).toEqual(tierSettings('medium'));
  });
});

describe('fpsSampler', () => {
  it('averages only consecutive active frames', () => {
    const s = fpsSampler(4);
    expect(s.add(1 / 60)).toBeUndefined();
    s.add(1 / 60);
    s.add(5); // idle gap in demand mode: ignored, not a 0.2 fps frame
    s.add(1 / 60);
    expect(s.add(1 / 60)).toBeCloseTo(60);
  });

  it('reports a slow device', () => {
    const s = fpsSampler(3);
    s.add(1 / 20);
    s.add(1 / 20);
    expect(s.add(1 / 20)).toBeCloseTo(20);
  });
});
