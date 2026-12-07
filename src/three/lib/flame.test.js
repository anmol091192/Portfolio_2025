import { describe, expect, it } from 'vitest';
import { FLAMES, flameAt, flameState } from './flame';

describe('flameState', () => {
  it('idles at the start of home and lifts off by its upper screen', () => {
    expect(flameState('home', 0)).toEqual(FLAMES.idle);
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
