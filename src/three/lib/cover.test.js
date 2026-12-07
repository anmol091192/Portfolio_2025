import { describe, expect, it } from 'vitest';
import { coverUv } from './cover';

describe('coverUv (object-fit: cover for a texture)', () => {
  it('crops the height of a tall image on a wide screen', () => {
    const { repeat, offset } = coverUv(2, 1, { x: 0.5, y: 0.5 });
    expect(repeat[0]).toBeCloseTo(1);
    expect(repeat[1]).toBeCloseTo(0.5);
    expect(offset[1]).toBeCloseTo(0.25);
  });

  it('crops the width of a wide image on a tall screen', () => {
    const { repeat, offset } = coverUv(0.5, 2, { x: 0.5, y: 0.5 });
    expect(repeat).toEqual([0.25, 1]);
    expect(offset[0]).toBeCloseTo(0.375);
  });

  it('keeps the focal point in view (y measured from the top)', () => {
    expect(coverUv(2, 1, { x: 0.5, y: 0 }).offset[1]).toBeCloseTo(0.5); // top of the image
    expect(coverUv(2, 1, { x: 0.5, y: 1 }).offset[1]).toBeCloseTo(0); // bottom
  });

  it('zooms around the focal point without leaving the texture', () => {
    const { repeat, offset } = coverUv(1, 1, { x: 1, y: 0.5 }, 1.25);
    expect(repeat[0]).toBeCloseTo(0.8);
    expect(offset[0] + repeat[0]).toBeLessThanOrEqual(1 + 1e-9);
    expect(offset[0]).toBeGreaterThanOrEqual(0);
  });

  it('defaults the focal point to the centre', () => {
    expect(coverUv(1, 1)).toEqual({ repeat: [1, 1], offset: [0, 0] });
  });
});
