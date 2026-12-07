// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FEED_URL, run } from './update-gallery.mjs';
import { galleryProblems } from './lib/validate.mjs';

/**
 * The CLI end to end, offline: fetch serves the saved ESA/Webb fixtures and
 * a small generated image stands in for the real download; everything is
 * written to a temp dir.
 */
const fixture = (name) => readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), 'utf8');
const DOWNLOAD = 'https://cdn.esawebb.org/archives/images/publicationjpg/potm2610a.jpg';

/** A 2400x1500 JPEG: dark and colourful by default, or bright. */
const testImage = (bright = false) => {
  const w = 2400;
  const h = 1500;
  const px = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 3;
      px[i] = bright ? 230 : Math.round((x / w) * 140);
      px[i + 1] = bright ? 225 : 30;
      px[i + 2] = bright ? 220 : Math.round((y / h) * 160);
    }
  }
  return sharp(px, { raw: { width: w, height: h, channels: 3 } }).jpeg().toBuffer();
};

const respond = (body, status = 200) => ({
  ok: status < 400,
  status,
  text: async () => String(body),
  arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength),
});

const fakeFetch = (overrides = {}) => {
  const calls = [];
  const routes = {
    [FEED_URL]: () => respond(fixture('potm-feed.xml')),
    'https://esawebb.org/images/potm2611a/': () => respond(fixture('potm2611a.html')),
    'https://esawebb.org/images/potm2610a/': () => respond(fixture('potm2610a.html')),
    ...overrides,
  };
  const fn = async (url) => {
    calls.push(url);
    const route = routes[url];
    if (!route) return respond('not found', 404);
    return route();
  };
  fn.calls = calls;
  return fn;
};

let dir;
let pub;
let galleryPath;
let image;

const seed = async (id, addedAt) => {
  const src = `/assets/images/background/${id}.webp`;
  await sharp({ create: { width: 64, height: 40, channels: 3, background: '#102030' } })
    .webp()
    .toFile(path.join(pub, src));
  return {
    id,
    title: id,
    caption: 'c',
    credit: 'NASA, ESA, CSA, STScI',
    license: 'CC BY 4.0',
    sourceUrl: `https://esawebb.org/images/${id}/`,
    src,
    srcMobile: null,
    addedAt,
    focal: { x: 0.5, y: 0.5 },
    source: 'seed',
  };
};

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'jwst-'));
  pub = path.join(dir, 'public');
  await mkdir(path.join(pub, 'assets/images/background'), { recursive: true });
  const images = [
    await seed('a', '2026-03-01'),
    await seed('b', '2026-01-01'),
    await seed('c', '2026-02-01'),
    await seed('d', '2026-04-01'),
    // An earlier robot pick: only feed items newer than it are considered.
    { ...(await seed('potm2609a', '2026-09-30')), source: 'potm', publishedAt: '2026-09-29T08:00:00.000Z' },
  ];
  galleryPath = path.join(dir, 'gallery.json');
  await writeFile(
    galleryPath,
    `${JSON.stringify({ updatedAt: '2026-10-01', slots: { about: 'a', experience: 'b', projects: 'c', apps: 'd' }, pinned: [], images }, null, 2)}\n`
  );
  image = await testImage();
});

afterEach(() => rm(dir, { recursive: true, force: true }));

const cli = (extra = [], fetchImpl = fakeFetch({ [DOWNLOAD]: () => respond(image) }), env = {}) => {
  const out = [];
  const err = [];
  return run({
    argv: ['--gallery', galleryPath, '--public', pub, ...extra],
    fetchImpl,
    now: new Date('2026-12-07T12:00:00Z'),
    log: (m) => out.push(m),
    error: (m) => err.push(m),
    env,
  }).then((code) => ({ code, out: out.join('\n'), err: err.join('\n') }));
};

const jwstDir = () => path.join(pub, 'assets/images/jwst');

describe('update-gallery CLI', () => {
  it('--dry-run prints the pick and writes nothing', async () => {
    const before = await readFile(galleryPath, 'utf8');
    const { code, out } = await cli(['--dry-run']);
    expect(code).toBe(0);
    expect(out).toMatch(/JWST: Stars brewing in a nebulous cauldron → experience/);
    expect(out).toMatch(/potm2611a .*aspect 3\.05/);
    expect(out).toMatch(/dry run: nothing written/);
    expect(await readFile(galleryPath, 'utf8')).toBe(before);
    expect(existsSync(jwstDir())).toBe(false);
  });

  it('writes both WebP sizes and a valid gallery entry with the verbatim credit', async () => {
    const summary = path.join(dir, 'summary.md');
    const { code } = await cli(['--summary', summary]);
    expect(code).toBe(0);

    const desktop = await sharp(path.join(jwstDir(), 'potm2610a-1920.webp')).metadata();
    const mobile = await sharp(path.join(jwstDir(), 'potm2610a-960.webp')).metadata();
    expect([desktop.format, desktop.width]).toEqual(['webp', 1920]);
    expect([mobile.format, mobile.width]).toEqual(['webp', 960]);

    const gallery = JSON.parse(await readFile(galleryPath, 'utf8'));
    const entry = gallery.images.find((i) => i.id === 'potm2610a');
    expect(entry).toMatchObject({
      title: 'Stars brewing in a nebulous cauldron',
      credit: 'ESA/Webb, NASA & CSA, E. Sabbi, M. Zamani (ESA/Webb)\nAcknowledgement: M. H. Özsaraç',
      license: 'CC BY 4.0',
      sourceUrl: 'https://esawebb.org/images/potm2610a/',
      src: '/assets/images/jwst/potm2610a-1920.webp',
      srcMobile: '/assets/images/jwst/potm2610a-960.webp',
      addedAt: '2026-12-07',
      source: 'potm',
    });
    expect(entry.caption.length).toBeLessThanOrEqual(200);
    expect(entry.caption).toMatch(/^In this Picture of the Month/);
    expect(gallery.slots.experience).toBe('potm2610a'); // b was the oldest
    expect(gallery.updatedAt).toBe('2026-12-07');
    // The same rules as src/data/data-integrity.test.js.
    expect(galleryProblems(gallery, { exists: (src) => existsSync(path.join(pub, src)) })).toEqual([]);
    expect(await readFile(summary, 'utf8')).toMatch(/Replaces b in the experience slot/);
  });

  it('hands the workflow exactly two outputs: changed and the PR title', async () => {
    const output = path.join(dir, 'github-output');
    await writeFile(output, '');
    await cli([], undefined, { GITHUB_OUTPUT: output });
    expect(await readFile(output, 'utf8')).toBe('changed=true\ntitle=JWST: Stars brewing in a nebulous cauldron → experience\n');
  });

  it('is a no-op the second time (idempotent)', async () => {
    expect((await cli()).code).toBe(0);
    const after = await readFile(galleryPath, 'utf8');
    const second = await cli();
    expect(second.code).toBe(0);
    expect(await readFile(galleryPath, 'utf8')).toBe(after);
  });

  it('exits 1 with a clear message when the feed cannot be fetched', async () => {
    const before = await readFile(galleryPath, 'utf8');
    const { code, err } = await cli([], fakeFetch({ [FEED_URL]: () => respond('down', 503) }));
    expect(code).toBe(1);
    expect(err).toMatch(/could not fetch https:\/\/esawebb\.org\/images\/potm\/feed\/: HTTP 503/);
    expect(await readFile(galleryPath, 'utf8')).toBe(before);
  });

  it('exits 1 when a detail page cannot be parsed', async () => {
    const { code, err } = await cli([], fakeFetch({ 'https://esawebb.org/images/potm2610a/': () => respond('<html></html>') }));
    expect(code).toBe(1);
    expect(err).toMatch(/no credit line/);
  });

  it('exits 0 and leaves the gallery unchanged when nothing is suitable', async () => {
    const before = await readFile(galleryPath, 'utf8');
    const bright = await testImage(true);
    const { code, out } = await cli([], fakeFetch({ [DOWNLOAD]: () => respond(bright) }));
    expect(code).toBe(0);
    expect(out).toMatch(/No suitable image/);
    expect(out).toMatch(/too bright/);
    expect(await readFile(galleryPath, 'utf8')).toBe(before);
    expect(existsSync(jwstDir())).toBe(false);
  });
});
