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
    expect(IDS.map((id) => SKIES[id].galaxies > 0)).toEqual([false, false, false, true, true]);
  });

  it('shows the Milky Way’s band brightest at the edge of the Solar System, gone once we leave the galaxy', () => {
    const bands = IDS.map((id) => SKIES[id].band);
    expect(Math.max(...bands)).toBe(SKIES.edge.band);
    expect(SKIES.deep.band).toBe(0);
  });

  it('is the chapter’s own sky once the crossfade is done', () => {
    expect(skyAt(IDS, 3, 10)).toEqual(SKIES.local);
  });

  it('starts a chapter on the previous chapter’s sky and blends smoothly', () => {
    expect(skyAt(IDS, 3, 0)).toEqual(SKIES.edge);
    const mid = skyAt(IDS, 3, 1.5);
    expect(mid.band).toBeLessThan(SKIES.edge.band);
    expect(mid.band).toBeGreaterThan(SKIES.local.band);
    expect(skyAt(IDS, 0, 0)).toEqual(SKIES.inner);
  });

  it('shows the end sky after a win', () => {
    expect(skyAt(IDS, 4, 0, true)).toEqual(SKIES.end);
  });
});
