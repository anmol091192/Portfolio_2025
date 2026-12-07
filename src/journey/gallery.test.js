import { describe, expect, it } from 'vitest';
import { galleryLabel, stepIndex } from './gallery';

describe('stepIndex', () => {
  it.each([
    [0, 1, 6, 1],
    [5, 1, 6, 0],
    [0, -1, 6, 5],
    [2, -8, 6, 0],
    [3, 0, 6, 3],
    [0, 1, 0, 0],
  ])('stepIndex(%i, %i, %i) = %i', (i, d, n, expected) => {
    expect(stepIndex(i, d, n)).toBe(expected);
  });
});

describe('galleryLabel', () => {
  it('pads both numbers', () => {
    expect(galleryLabel(1, 6)).toBe('JWST 02 / 06');
    expect(galleryLabel(11, 12)).toBe('JWST 12 / 12');
  });
});
