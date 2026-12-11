import { beforeEach, describe, expect, it } from 'vitest';
import { BEST_KEY, readBest, recordRun } from './best';

describe('best run', () => {
  beforeEach(() => localStorage.clear());

  it('is empty at first, and survives junk or an old format in storage', () => {
    expect(readBest()).toBeNull();
    localStorage.setItem(BEST_KEY, '{nope');
    expect(readBest()).toBeNull();
    localStorage.setItem(BEST_KEY, JSON.stringify({ chapter: 2, won: false, time: 50 }));
    expect(readBest()).toBeNull();
  });

  it('keeps the highest score', () => {
    recordRun({ score: 900, chapter: 2, won: false, time: 50 });
    expect(readBest()).toEqual({ score: 900, chapter: 2, won: false, time: 50 });
    recordRun({ score: 400, chapter: 1, won: false, time: 20 });
    expect(readBest().score).toBe(900);
    recordRun({ score: 6000, chapter: 4, won: true, time: 170 });
    expect(readBest()).toEqual({ score: 6000, chapter: 4, won: true, time: 170 });
  });

  it('ignores runs with no score', () => {
    expect(recordRun({ score: 0, chapter: 0, won: false, time: 1 })).toBeNull();
    expect(readBest()).toBeNull();
  });

  it('does not throw when storage is unavailable', () => {
    const storage = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    expect(readBest(storage)).toBeNull();
    expect(() => recordRun({ score: 5, chapter: 1, won: false, time: 1 }, storage)).not.toThrow();
  });
});
