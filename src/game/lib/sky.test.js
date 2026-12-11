import { describe, expect, it } from 'vitest';
import { CHAPTER_RULES } from './route';
import { ACCENT, SKIES, skyAt } from './sky';

const IDS = Object.keys(CHAPTER_RULES);

describe('sky', () => {
  it('has a sky for every chapter, plus the end', () => {
    IDS.forEach((id) => expect(SKIES[id]).toBeDefined());
    expect(SKIES.end).toBeDefined();
  });

  it('turns gold at TON 618, like the site’s ending', () => {
    expect(IDS.map((id) => ACCENT[id] || 'blue')).toEqual(['blue', 'blue', 'blue', 'blue', 'gold']);
  });

  it('dots the sky with distant galaxies once we leave the Solar System', () => {
    expect(IDS.map((id) => SKIES[id].galaxies > 0)).toEqual([false, false, true, true, true]);
  });

  it('is the chapter’s own sky once the crossfade is done', () => {
    expect(skyAt(IDS, 2, 10)).toEqual(SKIES.andromeda);
  });

  it('starts a chapter on the previous chapter’s sky and blends smoothly', () => {
    expect(skyAt(IDS, 2, 0)).toEqual(SKIES.planets);
    const mid = skyAt(IDS, 2, 1.5);
    expect(mid.band).toBeLessThan(SKIES.planets.band);
    expect(mid.band).toBeGreaterThan(SKIES.andromeda.band);
    expect(skyAt(IDS, 0, 0)).toEqual(SKIES.asteroids);
  });

  it('shows the end sky after a win', () => {
    expect(skyAt(IDS, 4, 0, true)).toEqual(SKIES.end);
  });
});
