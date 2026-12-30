// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// These tests encode real images with sharp: about 1–3 s each alone, over
// 5 s (Vitest's default) when the whole suite runs in parallel.
vi.setConfig({ testTimeout: 20_000 });
import { run } from './update-gallery.mjs';
import { run as addImage } from './add-image.mjs';
import { galleryProblems } from './lib/validate.mjs';
import { SOURCES } from './lib/sources.mjs';

/**
 * Both CLIs end to end, offline: fetch serves the saved ESA/Webb, ESA/Hubble
 * and NASA fixtures and a generated image stands in for each download;
 * everything is written to a temp dir.
 */
const fixture = (name) => readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), 'utf8');
const [WEBB, HUBBLE] = SOURCES;
const WEBB_DOWNLOAD = 'https://cdn.esawebb.org/archives/images/publicationjpg/potm2610a.jpg';
const HUBBLE_DOWNLOAD = 'https://cdn.esahubble.org/archives/images/publicationjpg/potm2611a.jpg';
const ROMAN_PAGE = 'https://science.nasa.gov/asset/roman/carina-nebula-complex/';
const ROMAN_DOWNLOAD =
  'https://assets.science.nasa.gov/content/dam/science/missions/rst/releases/2026/12/STScI-01M9127D0NP9VQR3GVYXKY7AYM.jpg/jcr:content/renditions/25-Cropped.jpeg';

// Hubble's live feed lists months of items; the test needs just one.
const hubbleFeed = `<?xml version="1.0"?><rss version="2.0"><channel><title>ESA/Hubble</title>
<item><title>New view of NGC 4394 raises the bar</title><link>https://esahubble.org/images/potm2611a/</link><pubDate>Tue, 24 Nov 2026 10:00:00 +0100</pubDate></item>
<item><title>Banner</title><link>https://esahubble.org/images/ST-ECF-Newsletters-Banner/</link><pubDate>Mon, 02 Nov 2026 18:42:48 +0100</pubDate></item>
<item><title>Cat’s Head Nebula</title><link>https://esahubble.org/images/heic2614a/</link><pubDate>Thu, 29 Oct 2026 15:00:00 +0100</pubDate></item>
</channel></rss>`;

/** A JPEG of the given size: dark and colourful by default, or bright. */
const testImage = ({ w = 2400, h = 1500, bright = false } = {}) => {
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

let images;

const fakeFetch = (overrides = {}) => {
  const calls = [];
  const routes = {
    [WEBB.feed]: () => respond(fixture('webb-potm-feed.xml')),
    [HUBBLE.feed]: () => respond(hubbleFeed),
    'https://esawebb.org/images/potm2611a/': () => respond(fixture('webb-potm2611a.html')),
    'https://esawebb.org/images/potm2610a/': () => respond(fixture('webb-potm2610a.html')),
    'https://esahubble.org/images/potm2611a/': () => respond(fixture('hubble-potm2611a.html')),
    [ROMAN_PAGE]: () => respond(fixture('nasa-roman-carina.html')),
    [WEBB_DOWNLOAD]: () => respond(images.webb),
    [HUBBLE_DOWNLOAD]: () => respond(images.hubble),
    [ROMAN_DOWNLOAD]: () => respond(images.roman),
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
    telescope: 'webb',
    src,
    srcMobile: null,
    addedAt,
    focal: { x: 0.5, y: 0.5 },
    source: 'seed',
  };
};

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'gallery-'));
  pub = path.join(dir, 'public');
  await mkdir(path.join(pub, 'assets/images/background'), { recursive: true });
  const seeded = [
    await seed('a', '2026-03-01'),
    await seed('b', '2026-01-01'),
    await seed('c', '2026-02-01'),
    await seed('d', '2026-04-01'),
    // An earlier robot pick: only Webb items newer than it are considered.
    { ...(await seed('webb-potm2609a', '2026-09-30')), source: 'webb-potm', publishedAt: '2026-09-29T08:00:00.000Z' },
  ];
  galleryPath = path.join(dir, 'gallery.json');
  await writeFile(
    galleryPath,
    `${JSON.stringify({ updatedAt: '2026-10-01', slots: { about: 'a', experience: 'b', projects: 'c', apps: 'd' }, pinned: [], images: seeded }, null, 2)}\n`
  );
  images = { webb: await testImage(), hubble: await testImage({ w: 2200, h: 2200 }), roman: await testImage({ w: 3000, h: 1865 }) };
});

afterEach(() => rm(dir, { recursive: true, force: true }));

const capture = (fn, extra, fetchImpl, env) => {
  const out = [];
  const err = [];
  return fn({
    argv: ['--gallery', galleryPath, '--public', pub, ...extra],
    fetchImpl,
    now: new Date('2026-12-07T12:00:00Z'),
    log: (m) => out.push(m),
    error: (m) => err.push(m),
    env,
  }).then((code) => ({ code, out: out.join('\n'), err: err.join('\n') }));
};
const cli = (extra = [], fetchImpl = fakeFetch(), env = {}) => capture(run, extra, fetchImpl, env);
const add = (extra = [], fetchImpl = fakeFetch()) => capture(addImage, extra, fetchImpl, {});

const galleryDir = () => path.join(pub, 'assets/images/gallery');
const readGallery = async () => JSON.parse(await readFile(galleryPath, 'utf8'));
const valid = (gallery) => galleryProblems(gallery, { exists: (src) => existsSync(path.join(pub, src)) });

describe('update-gallery CLI', () => {
  it('--dry-run prints one pick per source and writes nothing', async () => {
    const before = await readFile(galleryPath, 'utf8');
    const { code, out } = await cli(['--dry-run']);
    expect(code).toBe(0);
    expect(out).toMatch(/Stars brewing in a nebulous cauldron \(Webb\) → experience/);
    expect(out).toMatch(/New view of NGC 4394 raises the bar \(Hubble\) → projects/);
    expect(out).toMatch(/webb-potm2611a .*soft on/);
    expect(out).toMatch(/Enlargement per layout.*desktop 0\.94×/);
    expect(out).toMatch(/dry run: nothing written/);
    expect(await readFile(galleryPath, 'utf8')).toBe(before);
    expect(existsSync(galleryDir())).toBe(false);
  });

  it('writes the desktop file and the portrait crop, and valid entries with verbatim credits', async () => {
    const summary = path.join(dir, 'summary.md');
    const { code } = await cli(['--summary', summary]);
    expect(code).toBe(0);

    const desktop = await sharp(path.join(galleryDir(), 'webb-potm2610a.webp')).metadata();
    const portrait = await sharp(path.join(galleryDir(), 'webb-potm2610a-portrait.webp')).metadata();
    expect([desktop.format, desktop.width, desktop.height]).toEqual(['webp', 2048, 1280]);
    expect([portrait.format, portrait.width, portrait.height]).toEqual(['webp', 844, 1500]);
    const square = await sharp(path.join(galleryDir(), 'hubble-potm2611a.webp')).metadata();
    expect([square.width, square.height]).toEqual([2048, 2048]);

    const gallery = await readGallery();
    const webb = gallery.images.find((i) => i.id === 'webb-potm2610a');
    expect(webb).toMatchObject({
      title: 'Stars brewing in a nebulous cauldron',
      credit: 'ESA/Webb, NASA & CSA, E. Sabbi, M. Zamani (ESA/Webb)\nAcknowledgement: M. H. Özsaraç',
      license: 'CC BY 4.0',
      telescope: 'webb',
      sourceUrl: 'https://esawebb.org/images/potm2610a/',
      src: '/assets/images/gallery/webb-potm2610a.webp',
      srcMobile: '/assets/images/gallery/webb-potm2610a-portrait.webp',
      addedAt: '2026-12-07',
      source: 'webb-potm',
    });
    // The caption skips "In this Picture of the Month…" for the object itself.
    expect(webb.caption).toMatch(/^This is a star-forming region named LHA 120-N 159/);
    expect(webb.caption.length).toBeLessThanOrEqual(200);
    expect(webb.focalMobile.x).toBeGreaterThanOrEqual(0);

    const hubble = gallery.images.find((i) => i.id === 'hubble-potm2611a');
    expect(hubble).toMatchObject({ telescope: 'hubble', source: 'hubble-potm', credit: 'ESA/Hubble & NASA, E. Peng, D. Thilker and the MAUVE-HST Team' });
    expect(hubble.caption).toMatch(/^This galaxy is called NGC 4394/);

    expect(gallery.slots).toMatchObject({ experience: 'webb-potm2610a', projects: 'hubble-potm2611a' });
    expect(gallery.updatedAt).toBe('2026-12-07');
    // The same rules as src/data/data-integrity.test.js.
    expect(valid(gallery)).toEqual([]);
    const body = await readFile(summary, 'utf8');
    expect(body).toMatch(/Replaces b in the experience slot/);
    expect(body).toMatch(/Files: \/assets\/images\/gallery\/webb-potm2610a\.webp \(2048×1280, \d+ KB\)/);
  });

  it('hands the workflow exactly two outputs: changed and the PR title', async () => {
    const output = path.join(dir, 'github-output');
    await writeFile(output, '');
    await cli([], undefined, { GITHUB_OUTPUT: output });
    expect(await readFile(output, 'utf8')).toBe(
      'changed=true\ntitle=Space images: Stars brewing in a nebulous cauldron (Webb) → experience; New view of NGC 4394 raises the bar (Hubble) → projects\n'
    );
  });

  it('is a no-op the second time (idempotent)', async () => {
    expect((await cli()).code).toBe(0);
    const after = await readFile(galleryPath, 'utf8');
    const second = await cli();
    expect(second.code).toBe(0);
    expect(second.out).toMatch(/Gallery unchanged/);
    expect(await readFile(galleryPath, 'utf8')).toBe(after);
  });

  it('exits 1 with a clear message when a feed cannot be fetched', async () => {
    const before = await readFile(galleryPath, 'utf8');
    const { code, err } = await cli([], fakeFetch({ [HUBBLE.feed]: () => respond('down', 503) }));
    expect(code).toBe(1);
    expect(err).toMatch(/could not fetch https:\/\/esahubble\.org\/images\/feed\/: HTTP 503/);
    expect(await readFile(galleryPath, 'utf8')).toBe(before);
  });

  it('skips a detail page denied with HTTP 403 and still updates other sources', async () => {
    const { code, out, err } = await cli([], fakeFetch({
      'https://esahubble.org/images/potm2611a/': () => respond('forbidden', 403),
    }));
    expect(code).toBe(0);
    expect(err).toBe('');
    expect(out).toMatch(/potm2611a detail page returned HTTP 403; skipped and will retry next run/);
    expect(out).toMatch(/Stars brewing in a nebulous cauldron \(Webb\)/);
    const gallery = await readGallery();
    expect(gallery.images.some((image) => image.id === 'webb-potm2610a')).toBe(true);
    expect(gallery.images.some((image) => image.id === 'hubble-potm2611a')).toBe(false);
  });

  it('exits 1 when a detail page cannot be parsed', async () => {
    const { code, err } = await cli([], fakeFetch({ 'https://esawebb.org/images/potm2610a/': () => respond('<html></html>') }));
    expect(code).toBe(1);
    expect(err).toMatch(/no credit line/);
  });

  it('exits 0 and leaves the gallery unchanged when nothing is suitable', async () => {
    const before = await readFile(galleryPath, 'utf8');
    images = { webb: await testImage({ bright: true }), hubble: await testImage({ w: 1200, h: 800 }) };
    const { code, out } = await cli();
    expect(code).toBe(0);
    expect(out).toMatch(/no suitable image/);
    expect(out).toMatch(/too bright/);
    expect(out).toMatch(/hubble-potm2611a .*soft on desktop/);
    expect(await readFile(galleryPath, 'utf8')).toBe(before);
    expect(existsSync(galleryDir())).toBe(false);
  });
});

describe('add-image CLI', () => {
  it('adds a Roman image from its NASA page into the named slot', async () => {
    const { code, out } = await add(['--url', ROMAN_PAGE, '--slot', 'apps']);
    expect(code).toBe(0);
    expect(out).toMatch(/Carina Nebula Complex \(Roman\) → apps/);
    const gallery = await readGallery();
    expect(gallery.slots.apps).toBe('roman-carina-nebula-complex');
    expect(gallery.images.find((i) => i.id === 'roman-carina-nebula-complex')).toMatchObject({
      telescope: 'roman',
      source: 'manual',
      license: 'Public domain (NASA); credit requested',
      publishedAt: '2026-12-07T20:30:15.000Z',
      caption: expect.stringMatching(/^This billion-pixel image taken by NASA’s Nancy Grace Roman Space Telescope/),
      src: '/assets/images/gallery/roman-carina-nebula-complex.webp',
    });
    expect(valid(gallery)).toEqual([]);
  });

  it('refuses an image that would look soft, unless forced', async () => {
    images.roman = await testImage({ w: 1400, h: 900 });
    const refused = await add(['--url', ROMAN_PAGE]);
    expect(refused.code).toBe(1);
    expect(refused.err).toMatch(/soft on desktop/);
    expect((await readGallery()).images.some((i) => i.id.startsWith('roman-'))).toBe(false);

    const forced = await add(['--url', ROMAN_PAGE, '--force']);
    expect(forced.code).toBe(0);
    expect(forced.out).toMatch(/Added with --force despite: soft on desktop/);
  });

  it('pins on request, and is a no-op for an image already there', async () => {
    await add(['--url', ROMAN_PAGE, '--pin']);
    expect((await readGallery()).pinned).toEqual(['roman-carina-nebula-complex']);
    const again = await add(['--url', ROMAN_PAGE]);
    expect(again.out).toMatch(/already in the gallery/);
  });

  it('exits 1 on a missing --url, an unknown site or an unknown slot', async () => {
    expect((await add([])).err).toMatch(/--url <image page> is required/);
    expect((await add(['--url', 'https://example.org/x/'])).err).toMatch(/no parser/);
    expect((await add(['--url', ROMAN_PAGE, '--slot', 'home'])).err).toMatch(/unknown slot "home"/);
  });
});
