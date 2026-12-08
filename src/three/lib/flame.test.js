import { describe, expect, it } from 'vitest';
import { FLAMES, flameAt, flameState, ignition } from './flame';

describe('flameState', () => {
  it('is cold on the pad before ignition, so the rocket stands on the pad instead of hovering', () => {
    for (const sp of [0, 0.03, 0.05]) {
      expect(flameState('home', sp).length).toBe(0);
      expect(flameState('home', sp).intensity).toBe(0);
    }
    expect(flameState('home', 0.08).length).toBeGreaterThan(0); // ignition has started
  });

  it('lifts off by the upper screen of home', () => {
    expect(flameState('home', 2 / 3)).toEqual(FLAMES.liftoff);
  });

  it('is a deep-space plume at JWST stops', () => {
    for (const id of ['about', 'experience', 'projects', 'apps']) expect(flameState(id, 0.5)).toEqual(FLAMES.deep);
  });

  it('stretches toward the black hole and fades into the Singularity', () => {
    expect(flameState('certificates', 1).length).toBeCloseTo(FLAMES.stretched.length);
    const end = flameState('contact', 1);
    for (const k of ['length', 'width', 'intensity']) expect(end[k]).toBeCloseTo(FLAMES.fading[k]);
  });

  it('never jumps between consecutive inputs across the whole journey', () => {
    let prev = flameAt(0);
    for (let i = 1; i <= 2000; i += 1) {
      const next = flameAt(i / 2000);
      expect(Math.abs(next.length - prev.length)).toBeLessThan(0.01);
      expect(Math.abs(next.intensity - prev.intensity)).toBeLessThan(0.03);
      next.edge.forEach((v, k) => expect(Math.abs(v - prev.edge[k])).toBeLessThan(0.03));
      prev = next;
    }
  });
});

describe('ignition', () => {
  it('is 0 for a cold engine, so no plume, trail or glow is drawn on the pad', () => {
    expect(ignition(FLAMES.cold)).toBe(0);
    expect(ignition(flameState('home', 0))).toBe(0);
  });

  it('fades the glow in as the engine lights, and is full once burning', () => {
    const lighting = ignition(flameState('home', 0.07));
    expect(lighting).toBeGreaterThan(0);
    expect(lighting).toBeLessThan(1);
    for (const k of ['liftoff', 'deep', 'stretched', 'fading']) expect(ignition(FLAMES[k])).toBe(1);
  });
});
