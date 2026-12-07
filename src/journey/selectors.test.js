import { describe, expect, it } from 'vitest';
import { JOURNEY } from './config';
import {
  getStop,
  getSlotImage,
  getGalleryImage,
  getGalleryIndex,
  progressToStop,
  stopRange,
} from './selectors';

const GALLERY = {
  slots: { about: 'a', apps: 'b' },
  pinned: [],
  images: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }],
};

const JOURNEY_3 = [
  { id: 'one', weight: 2 },
  { id: 'two', weight: 1 },
  { id: 'three', weight: 1 },
];

describe('getStop', () => {
  it('returns the journey entry for an id', () => {
    expect(getStop('about')).toBe(JOURNEY.find((s) => s.id === 'about'));
  });
  it('returns undefined for an unknown id', () => {
    expect(getStop('mars')).toBeUndefined();
    expect(getStop(undefined)).toBeUndefined();
  });
});

describe('gallery selectors', () => {
  it('resolves a slot to its image', () => {
    expect(getSlotImage('apps', GALLERY)).toEqual({ id: 'b', title: 'B' });
  });
  it('returns undefined for an unknown slot or a slot pointing nowhere', () => {
    expect(getSlotImage('nope', GALLERY)).toBeUndefined();
    expect(getSlotImage('about', { ...GALLERY, images: [] })).toBeUndefined();
  });
  it('looks images up by id', () => {
    expect(getGalleryImage('c', GALLERY).title).toBe('C');
    expect(getGalleryImage('zzz', GALLERY)).toBeUndefined();
  });
  it('returns the index of an image, or undefined', () => {
    expect(getGalleryIndex('a', GALLERY)).toBe(0);
    expect(getGalleryIndex('c', GALLERY)).toBe(2);
    expect(getGalleryIndex('zzz', GALLERY)).toBeUndefined();
  });
  it('works against the real gallery by default', () => {
    expect(getSlotImage('about')).toBeDefined();
  });
});

describe('stopRange', () => {
  it('splits 0..1 by weight', () => {
    expect(stopRange('one', JOURNEY_3)).toEqual([0, 0.5]);
    expect(stopRange('two', JOURNEY_3)).toEqual([0.5, 0.75]);
    expect(stopRange('three', JOURNEY_3)).toEqual([0.75, 1]);
  });
  it('returns undefined for an unknown id', () => {
    expect(stopRange('nope', JOURNEY_3)).toBeUndefined();
  });
  it('gives contiguous, non-overlapping ranges covering 0..1 for the real journey', () => {
    const ranges = JOURNEY.map((s) => stopRange(s.id));
    expect(ranges[0][0]).toBe(0);
    expect(ranges.at(-1)[1]).toBeCloseTo(1, 12);
    for (let i = 1; i < ranges.length; i++) {
      expect(ranges[i][0]).toBeCloseTo(ranges[i - 1][1], 12);
      expect(ranges[i][1]).toBeGreaterThan(ranges[i][0]);
    }
  });
  it('treats a missing weight as 1', () => {
    expect(stopRange('b', [{ id: 'a' }, { id: 'b' }])).toEqual([0.5, 1]);
  });
});

describe('progressToStop', () => {
  it('maps progress to the stop whose range contains it', () => {
    expect(progressToStop(0.1, JOURNEY_3).id).toBe('one');
    expect(progressToStop(0.6, JOURNEY_3).id).toBe('two');
    expect(progressToStop(0.9, JOURNEY_3).id).toBe('three');
  });
  it('gives an exact boundary to the later stop', () => {
    expect(progressToStop(0.5, JOURNEY_3).id).toBe('two');
    expect(progressToStop(0.75, JOURNEY_3).id).toBe('three');
  });
  it('clamps below 0 and above 1', () => {
    expect(progressToStop(-3, JOURNEY_3).id).toBe('one');
    expect(progressToStop(1, JOURNEY_3).id).toBe('three');
    expect(progressToStop(7, JOURNEY_3).id).toBe('three');
  });
  it('treats NaN as the start', () => {
    expect(progressToStop(NaN, JOURNEY_3).id).toBe('one');
  });
  it('starts at Earth and ends at the Singularity on the real journey', () => {
    expect(progressToStop(0).id).toBe('home');
    expect(progressToStop(1).id).toBe('contact');
  });
});
