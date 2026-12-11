// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { firstSentence, makeCaption, stripHtml, trimToWord } from './caption.mjs';
import { blankEdgeShare, imageStats, pickBest, rejectReasons } from './filter.mjs';
import { rotate } from './rotate.mjs';
import { galleryProblems } from './validate.mjs';

describe('caption', () => {
  it('strips tags and entities', () => {
    expect(stripHtml('<p>Stars &amp; dust in <a href="x">Carina</a> &#8212; &rsquo;wow&rsquo;&nbsp;!</p>')).toBe('Stars & dust in Carina — ’wow’ !');
    expect(stripHtml('A<br />B')).toBe('A\nB');
  });

  it('keeps a short first sentence intact', () => {
    expect(makeCaption('<p>A small nebula. It glows.</p>')).toBe('A small nebula.');
    expect(firstSentence('N159 is 161 000 light-years away. Next.')).toBe('N159 is 161 000 light-years away.');
    expect(firstSentence('No full stop here')).toBe('No full stop here');
  });

  it('skips sentences about the release rather than the object', () => {
    expect(makeCaption("<p>Today’s ESA/Hubble Picture of the Month gives us a lesson. This cluster is M30.</p>")).toBe('This cluster is M30.');
    expect(
      makeCaption('<p>The view in the latest ESA/Webb Picture of the Week is misty. Previous images include the Cliffs. Carina glows.</p>')
    ).toBe('Carina glows.');
    // Nothing else to say: better the release sentence than no caption.
    expect(makeCaption('<p>A galaxy stars in today’s Picture of the Month.</p>')).toBe('A galaxy stars in today’s Picture of the Month.');
  });

  it('cuts at a word boundary at or under 200 characters', () => {
    const long = `${'word '.repeat(60)}end.`;
    const out = makeCaption(long);
    expect(out.length).toBeLessThanOrEqual(200);
    expect(out.endsWith('word…')).toBe(true);
    expect(trimToWord('alpha beta, gamma', 13)).toBe('alpha beta…');
  });
});

describe('filter', () => {
  const ok = { id: 'potm1', title: 'A nebula', width: 4000, height: 2500, luminance: 0.2, colourfulness: 0.3 };

  it.each([
    ['too small', { width: 1600, height: 1000 }, /soft on desktop/],
    ['portrait', { width: 2000, height: 3000 }, /soft on desktop/],
    ['too wide', { width: 34188, height: 11215 }, /soft on desktop/],
    ['no size', { width: undefined }, /unknown pixel size/],
    ['annotated', { title: 'Annotated image of N159' }, /not a clean photograph \(annotated\)/],
    ['compass', { title: 'N159 (compass image)' }, /photograph \(compass\)/],
    ['scale bar', { title: 'With scale bar' }, /photograph \(scale bar\)/],
    ['comparison', { id: 'potm2601-comparison' }, /photograph \(comparison\)/],
    ['artist’s concept', { title: 'White Dwarf over Time (artist’s concept)' }, /photograph \(artist’s\)/],
    ['illustration', { title: 'Illustration of a disc' }, /photograph \(illustration\)/],
    ['too bright', { luminance: 0.36 }, /too bright/],
  ])('rejects %s', (_, change, reason) => {
    const reasons = rejectReasons({ ...ok, ...change });
    expect(reasons[0]).toMatch(reason);
  });

  it('rejects an image that is dull where a desktop visitor sees it (the rocket’s side)', () => {
    expect(rejectReasons({ ...ok, windowColourfulness: 0.069 })).toEqual([
      'dull on the rocket’s side of a desktop screen: colourfulness 0.07 (< 0.08)',
    ]);
    expect(rejectReasons({ ...ok, windowColourfulness: 0.1 })).toEqual([]);
  });

  it('ranks by what shows on the rocket’s side when that is known', () => {
    const pick = pickBest([
      { ...ok, id: 'vivid-overall', colourfulness: 0.5, windowColourfulness: 0.1 },
      { ...ok, id: 'vivid-where-it-shows', colourfulness: 0.2, windowColourfulness: 0.3 },
    ]);
    expect(pick.id).toBe('vivid-where-it-shows');
  });

  it('rejects a mosaic with empty no-data areas along its edges', () => {
    expect(rejectReasons({ ...ok, blankEdges: 0.08 })).toEqual(['empty (no-data) areas along the edges: 8% of the border']);
    expect(rejectReasons({ ...ok, blankEdges: 0.01 })).toEqual([]);
  });

  it('measures how much of the border is pure black', () => {
    // 50×50 grey image with a black notch 10 px wide down the left edge.
    const w = 50;
    const px = new Uint8Array(w * w * 3).fill(60);
    for (let y = 0; y < w; y += 1) for (let x = 0; x < 10; x += 1) px.fill(0, (y * w + x) * 3, (y * w + x) * 3 + 3);
    const share = blankEdgeShare(px, w, w, 3);
    expect(share).toBeGreaterThan(0.2);
    expect(blankEdgeShare(new Uint8Array(w * w * 3).fill(60), w, w, 3)).toBe(0);
    // Dark sky isn't empty: deep but non-zero pixels don't count.
    expect(blankEdgeShare(new Uint8Array(w * w * 3).fill(12), w, w, 3)).toBe(0);
  });

  it('accepts a square image (Hubble’s monthly pictures often are)', () => {
    expect(rejectReasons({ ...ok, width: 4198, height: 4338 })).toEqual([]);
  });

  it('passes a suitable image, and skips the brightness check until it is known', () => {
    expect(rejectReasons(ok)).toEqual([]);
    expect(rejectReasons({ ...ok, luminance: undefined })).toEqual([]);
  });

  it('picks the most colourful suitable image', () => {
    const pick = pickBest([
      { ...ok, id: 'dull', colourfulness: 0.1 },
      { ...ok, id: 'vivid', colourfulness: 0.4 },
      { ...ok, id: 'vivid-but-bright', colourfulness: 0.9, luminance: 0.5 },
    ]);
    expect(pick.id).toBe('vivid');
    expect(pickBest([{ ...ok, width: 100 }])).toBeNull();
  });

  it('measures luminance and colourfulness from pixels', () => {
    const grey = imageStats(new Uint8Array([128, 128, 128, 128, 128, 128]));
    expect(grey.luminance).toBeCloseTo(0.5, 2);
    expect(grey.colourfulness).toBeCloseTo(0, 5);
    const vivid = imageStats(new Uint8Array([255, 0, 0, 0, 0, 255, 0, 255, 0]));
    expect(vivid.colourfulness).toBeGreaterThan(0.3);
    expect(imageStats(new Uint8Array([]))).toEqual({ luminance: 0, colourfulness: 0 });
  });
});

describe('rotate', () => {
  const img = (id, addedAt) => ({ id, addedAt, src: `/assets/images/gallery/${id}.webp`, srcMobile: null });
  const base = () => ({
    updatedAt: '2026-01-01',
    slots: { about: 'a', experience: 'b', projects: 'c', apps: 'd' },
    pinned: [],
    images: [img('a', '2026-03-01'), img('b', '2026-01-01'), img('c', '2026-02-01'), img('d', '2026-04-01')],
  });
  const entry = img('new', '2026-12-07');

  it('replaces the oldest unpinned slot and keeps the old image in the pool', () => {
    const r = rotate(base(), entry, { today: '2026-12-07' });
    expect(r).toMatchObject({ slot: 'experience', replaced: 'b', changed: true, removed: [] });
    expect(r.gallery.slots.experience).toBe('new');
    expect(r.gallery.images.map((i) => i.id)).toContain('b');
    expect(r.gallery.updatedAt).toBe('2026-12-07');
  });

  it('never touches a pinned image', () => {
    const g = { ...base(), pinned: ['b'] };
    const r = rotate(g, entry);
    expect(r.slot).toBe('projects');
    expect(r.gallery.slots.experience).toBe('b');
  });

  it('prunes to the limit, oldest first, returning the files to delete', () => {
    const g = base();
    g.images.push(img('old1', '2025-01-01'), img('old2', '2025-02-01'));
    const r = rotate(g, entry, { max: 6 });
    expect(r.gallery.images).toHaveLength(6);
    // b left its slot, so it is the next oldest after old1 that can go.
    expect(r.removed).toEqual(['old1']);
    expect(r.filesToDelete).toEqual(['/assets/images/gallery/old1.webp']);
  });

  it('never prunes an image that fills a slot, a pinned one, or the new one', () => {
    const g = { ...base(), pinned: ['x'] };
    g.images.push(img('x', '2020-01-01'));
    const r = rotate(g, entry, { max: 1 });
    const left = r.gallery.images.map((i) => i.id);
    for (const id of ['x', 'new', ...Object.values(r.gallery.slots)]) expect(left).toContain(id);
  });

  it('keeps a file another remaining image still uses', () => {
    const g = base();
    g.images.push({ ...img('dup', '2025-01-01'), src: '/assets/images/gallery/d.webp' });
    const r = rotate(g, entry, { max: 5 });
    expect(r.removed).toEqual(['dup']);
    expect(r.filesToDelete).toEqual([]);
  });

  it('with every slot pinned, leaves the slots alone and still adds the image to the pool', () => {
    const g = { ...base(), pinned: ['a', 'b', 'c', 'd'] };
    const r = rotate(g, entry);
    expect(r.slot).toBeNull();
    expect(r.gallery.slots).toEqual(g.slots);
    expect(r.gallery.images.map((i) => i.id)).toContain('new');
  });

  it('puts the image in a named slot, and can pin it', () => {
    const r = rotate(base(), entry, { slot: 'apps', pin: true });
    expect(r).toMatchObject({ slot: 'apps', replaced: 'd' });
    expect(r.gallery.pinned).toEqual(['new']);
    expect(r.gallery.images.map((i) => i.id)).toContain('d');
    expect(() => rotate(base(), entry, { slot: 'home' })).toThrow(/unknown slot "home"/);
  });

  it('is a no-op for an image that is already there', () => {
    const g = base();
    const r = rotate(g, img('a', '2026-12-07'));
    expect(r.changed).toBe(false);
    expect(r.gallery).toBe(g);
  });
});

describe('galleryProblems', () => {
  it('reports broken slots, pins, missing files, credits and non-https sources', () => {
    const problems = galleryProblems(
      {
        slots: { about: 'missing' },
        pinned: ['gone'],
        images: [
          { id: 'a', src: '/x.webp', credit: '', sourceUrl: 'http://x', telescope: 'webb' },
          { id: 'a', src: '/y.webp', credit: 'C', sourceUrl: 'https://x', telescope: 'webb' },
        ],
      },
      { exists: (src) => src === '/y.webp' }
    );
    expect(problems).toEqual([
      'duplicate image ids: a',
      'slot about points at missing image missing',
      'pinned image gone is missing',
      'a: file /x.webp is missing',
      'a: no credit',
      'a: sourceUrl must be https',
    ]);
  });

  it('rejects a credit that is still a TODO placeholder (Phase 9: hard failure)', () => {
    const problems = galleryProblems(
      {
        slots: {},
        pinned: [],
        images: [{ id: 'b', src: '/y.webp', credit: ' todo: confirm', sourceUrl: 'https://x', telescope: 'hubble' }],
      },
      { exists: () => true }
    );
    expect(problems).toEqual(['b: credit is still a TODO']);
  });

  it('requires a known telescope on every image (the card names it)', () => {
    const problems = galleryProblems(
      {
        slots: {},
        pinned: [],
        images: [
          { id: 'c', src: '/y.webp', credit: 'C', sourceUrl: 'https://x' },
          { id: 'd', src: '/y.webp', credit: 'C', sourceUrl: 'https://x', telescope: 'kepler' },
        ],
      },
      { exists: () => true }
    );
    expect(problems).toEqual(['c: telescope must be one of webb, hubble, roman', 'd: telescope must be one of webb, hubble, roman']);
  });
});
