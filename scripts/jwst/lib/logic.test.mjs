// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { firstSentence, makeCaption, stripHtml, trimToWord } from './caption.mjs';
import { imageStats, pickBest, rejectReasons } from './filter.mjs';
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
    ['too small', { width: 1600, height: 1000 }, /too small/],
    ['portrait', { width: 2000, height: 3000 }, /aspect/],
    ['too wide', { width: 34188, height: 11215 }, /aspect 3\.05/],
    ['annotated', { title: 'Annotated image of N159' }, /variant.*annotated/],
    ['compass', { title: 'N159 (compass image)' }, /variant.*compass/],
    ['scale bar', { title: 'With scale bar' }, /variant.*scale bar/],
    ['comparison', { id: 'potm2601-comparison' }, /variant.*comparison/],
    ['too bright', { luminance: 0.36 }, /too bright/],
  ])('rejects %s', (_, change, reason) => {
    const reasons = rejectReasons({ ...ok, ...change });
    expect(reasons).toHaveLength(1);
    expect(reasons[0]).toMatch(reason);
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
  const img = (id, addedAt) => ({ id, addedAt, src: `/assets/images/jwst/${id}.webp`, srcMobile: null });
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
    expect(r.filesToDelete).toEqual(['/assets/images/jwst/old1.webp']);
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
    g.images.push({ ...img('dup', '2025-01-01'), src: '/assets/images/jwst/d.webp' });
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
          { id: 'a', src: '/x.webp', credit: '', sourceUrl: 'http://x' },
          { id: 'a', src: '/y.webp', credit: 'C', sourceUrl: 'https://x' },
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
        images: [{ id: 'b', src: '/y.webp', credit: ' todo: confirm', sourceUrl: 'https://x' }],
      },
      { exists: () => true }
    );
    expect(problems).toEqual(['b: credit is still a TODO']);
  });
});
