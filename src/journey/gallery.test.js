import { describe, expect, it } from 'vitest';
import { galleryLabel, stepIndex, telescopeLine } from './gallery';
import { TELESCOPES, getTelescope } from './telescopes';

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
  // No telescope name here: the gallery mixes telescopes, and "WEBB 02 / 06"
  // would read as "the second of six Webb images".
  it('pads both numbers', () => {
    expect(galleryLabel(1, 6)).toBe('02 / 06');
    expect(galleryLabel(11, 12)).toBe('12 / 12');
  });
});

describe('telescopeLine', () => {
  it('names the telescope and the light it saw', () => {
    expect(telescopeLine({ telescope: 'webb' })).toEqual({ text: 'Webb · Infrared', title: 'James Webb Space Telescope' });
    expect(telescopeLine({ telescope: 'hubble' }).text).toBe('Hubble · Visible light');
    expect(telescopeLine({ telescope: 'roman' }).text).toBe('Roman · Near-infrared');
  });

  it('names both for a two-telescope composite', () => {
    expect(telescopeLine({ telescope: ['webb', 'hubble'] })).toEqual({
      text: 'Webb & Hubble · Infrared & visible light',
      title: 'James Webb Space Telescope & Hubble Space Telescope',
    });
  });

  it('is null for an image without a known telescope (the card just leaves the line out)', () => {
    expect(telescopeLine({ telescope: ['webb', 'kepler'] })).toBeNull();
    expect(telescopeLine({ telescope: [] })).toBeNull();
    expect(telescopeLine({})).toBeNull();
    expect(telescopeLine({ telescope: 'toString' })).toBeNull();
    expect(telescopeLine(undefined)).toBeNull();
  });
});

describe('TELESCOPES', () => {
  it('gives every telescope a label, a full name and a kind of light', () => {
    for (const [id, t] of Object.entries(TELESCOPES)) {
      expect(getTelescope(id)).toBe(t);
      expect(t.label && t.name && t.light, id).toBeTruthy();
    }
  });
});
