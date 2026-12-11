// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseFeed } from './parseFeed.mjs';
import { parseDetailPage } from './parseDetailPage.mjs';
import { parseNasaPage } from './parseNasaPage.mjs';
import { SOURCES, feedItems, pageSource } from './sources.mjs';

const fixture = (name) => readFileSync(new URL(`../__fixtures__/${name}`, import.meta.url), 'utf8');
const rss = (items) => `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${items}</channel></rss>`;

describe('SOURCES (live feed fixtures, Dec 2026)', () => {
  const source = (id) => SOURCES.find((s) => s.id === id);

  it('reads Webb’s monthly pictures from its all-images feed (its POTM feed went empty)', () => {
    const items = feedItems(source('webb-potm'), parseFeed(fixture('webb-images-feed.xml')));
    expect(items.length).toBeGreaterThan(5);
    expect(items.every((i) => /^potm\d{4}[a-z]$/.test(i.id))).toBe(true);
    expect(items[0].link).toMatch(/^https:\/\/esawebb\.org\/images\/potm2611[a-z]\/$/);
  });

  it('reads Hubble’s monthly pictures, skipping banners, artist’s concepts and science releases', () => {
    const items = feedItems(source('hubble-potm'), parseFeed(fixture('hubble-images-feed.xml')));
    expect(items.map((i) => i.id).slice(0, 2)).toEqual(['potm2611a', 'potm2610a']);
    expect(items.every((i) => i.id.startsWith('potm'))).toBe(true);
  });

  it('gives each source a telescope, a licence and an https feed', () => {
    for (const s of SOURCES) {
      expect(['webb', 'hubble', 'roman']).toContain(s.telescope);
      expect(s.license).toBeTruthy();
      expect(s.feed).toMatch(/^https:\/\//);
    }
  });
});

describe('pageSource (for add-image)', () => {
  it.each([
    ['https://esawebb.org/images/potm2611a/', 'esa', 'webb', 'webb-potm2611a'],
    ['https://esahubble.org/images/potm2611a/', 'esa', 'hubble', 'hubble-potm2611a'],
    ['https://science.nasa.gov/asset/roman/carina-nebula-complex/', 'nasa', 'roman', 'roman-carina-nebula-complex'],
    ['https://science.nasa.gov/asset/webb/cosmic-cliffs/', 'nasa', 'webb', 'webb-cosmic-cliffs'],
  ])('%s', (url, parser, telescope, id) => {
    expect(pageSource(url)).toMatchObject({ parser, telescope, id });
  });

  it('refuses pages it has no parser for, and plain http', () => {
    expect(() => pageSource('https://example.org/images/x/')).toThrow(/no parser/);
    expect(() => pageSource('http://esawebb.org/images/potm2611a/')).toThrow(/https/);
  });
});

describe('parseNasaPage (live NASA asset pages, Roman first light)', () => {
  const carina = parseNasaPage(fixture('nasa-roman-carina.html'), 'https://science.nasa.gov/asset/roman/carina-nebula-complex/');

  it('reads the title, the credit verbatim, the description and the publication date', () => {
    expect(carina.title).toBe('Carina Nebula Complex');
    expect(carina.credit).toBe(
      'Image: NASA, STScI, Caltech/IPAC; Image Processing: Joseph DePasquale (STScI), Alyssa Pagan (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA-GSFC)'
    );
    expect(carina.description).toMatch(/^This billion-pixel image taken by NASA’s Nancy Grace Roman Space Telescope/);
    expect(carina.publishedAt).toBe('2026-12-07T20:30:15.000Z');
  });

  // Roman's mosaics have jagged black no-data borders; the "Cropped" set
  // (everything from the first "Cropped" entry on) trims them away.
  it('picks the smallest large JPEG from the cropped set, never the gigapixel originals', () => {
    expect(carina.download).toMatchObject({ width: 9811, height: 6936, cropped: true, mb: 83.87 });
    expect(carina.download.url).toMatch(/renditions\/25-Cropped\.jpeg$/);
    expect([carina.width, carina.height]).toEqual([9811, 6936]);
    expect(carina.downloads.some((d) => d.width === 45680 && !d.cropped)).toBe(true);
  });

  it('counts entries after the first "Cropped" one as cropped, even when unlabelled', () => {
    const gc = parseNasaPage(fixture('nasa-roman-galactic-center.html'), 'https://science.nasa.gov/asset/roman/galactic-center/');
    expect(gc.download).toMatchObject({ width: 10861, height: 12935, cropped: true });
    expect(gc.downloads.find((d) => d.width === 1679).cropped).toBe(true);
    expect(gc.downloads.find((d) => d.width === 3617).cropped).toBe(false);
  });

  it('uses the uncropped set when there is no cropped one, and the largest within the cap when nothing reaches 4000px', () => {
    const li = (name, href, mb) =>
      `<li><div class="stma-download-name">${name}</div><span>jpg (${mb} MB)</span><a href="${href}"></a></li>`;
    const page = (items) =>
      `<h1>T</h1><span>Credit</span></div><div>NASA</div><div class="stma-downloads-wrapper"><ul>${items}</ul></div>`;
    const items = li('1000 × 800', '/a.jpg', 1) + li('3000 × 2000', '/b.jpg', 9) + li('9000 × 6000', '/c.jpg', 400);
    const a = parseNasaPage(page(items), 'https://science.nasa.gov/asset/roman/x/');
    expect(a.download).toMatchObject({ url: 'https://science.nasa.gov/b.jpg', cropped: false });
  });

  it('throws without a credit or a usable download', () => {
    expect(() => parseNasaPage('<h1>T</h1>', 'u')).toThrow(/credit/);
    expect(() =>
      parseNasaPage('<h1>T</h1><span>Credit</span></div><div class="x">NASA</div><div class="stma-downloads-wrapper"></div>', 'u')
    ).toThrow(/download/);
  });
});

describe('parseFeed (live feed fixture)', () => {
  const items = parseFeed(fixture('webb-potm-feed.xml'));

  it('extracts id, title, link, pubDate and description, newest first', () => {
    expect(items.length).toBeGreaterThan(5);
    expect(items[0]).toEqual({
      id: 'potm2611a',
      title: 'Heavyweight stars at the heart of the Carina Nebula',
      link: 'https://esawebb.org/images/potm2611a/',
      pubDate: '2026-12-03T09:00:00.000Z',
      description: 'potm2611 - Heavyweight stars at the heart of the Carina Nebula',
    });
    const dates = items.map((i) => i.pubDate);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('tolerates a missing description', () => {
    const [item] = parseFeed(
      rss('<item><title>A</title><link>https://esawebb.org/images/potm9901a/</link><pubDate>Thu, 03 Dec 2026 10:00:00 +0100</pubDate></item>')
    );
    expect(item).toMatchObject({ id: 'potm9901a', description: '' });
  });

  it('ignores items that are not image pages', () => {
    const items2 = parseFeed(
      rss(
        '<item><title>V</title><link>https://esawebb.org/videos/potm9901a/</link><pubDate>Thu, 03 Dec 2026 10:00:00 +0100</pubDate></item>' +
          '<item><title>No date</title><link>https://esawebb.org/images/potm9902a/</link></item>' +
          '<item><title>I</title><link>https://esawebb.org/images/potm9903a/</link><pubDate>Thu, 03 Dec 2026 10:00:00 +0100</pubDate></item>'
      )
    );
    expect(items2.map((i) => i.id)).toEqual(['potm9903a']);
  });

  it('throws on something that is not an RSS feed (a broken fetch fails the run)', () => {
    expect(() => parseFeed('<html><body>Maintenance</body></html>')).toThrow(/not an RSS/);
  });
});

describe('parseDetailPage (live page fixtures)', () => {
  const page = parseDetailPage(fixture('webb-potm2611a.html'), 'https://esawebb.org/images/potm2611a/');

  it('reads the credit line verbatim', () => {
    expect(page.credit).toBe('ESA/Webb, NASA & CSA, M. Reiter');
    const other = parseDetailPage(fixture('webb-potm2610a.html'), 'https://esawebb.org/images/potm2610a/');
    expect(other.credit).toBe('ESA/Webb, NASA & CSA, E. Sabbi, M. Zamani (ESA/Webb)\nAcknowledgement: M. H. Özsaraç');
  });

  it('reads the title, the description and the pixel size of the original', () => {
    expect(page.title).toBe('Heavyweight stars at the heart of the Carina Nebula');
    expect(page.description).toMatch(/^The misty panorama revealed in the latest ESA\/Webb Picture of the Month/);
    expect(page.description).not.toMatch(/Image Description/);
    expect(page).toMatchObject({ width: 34188, height: 11215 });
  });

  it('picks the largest practical download: Publication JPEG, never the ~100 MB original or a TIFF', () => {
    expect(page.download).toEqual({
      url: 'https://cdn.esawebb.org/archives/images/publicationjpg/potm2611a.jpg',
      label: 'Publication JPEG',
    });
    expect(page.downloads.map((d) => d.label)).toContain('Large JPEG');
    expect(page.downloads.every((d) => /\.(jpe?g|png)$/.test(d.url))).toBe(true);
  });

  it('falls back to the widest wallpaper, resolving relative links', () => {
    const html =
      '<h1>T</h1><strong>Credit:</strong><div class="credit"><p>X</p></div>' +
      '<th>Size:</th><td>4000 x 2000 px</td>' +
      '<a href="/w/1280.jpg">1280x720 (HD)</a><a href="/w/3840.jpg">3840x2160 (UHD)</a>';
    expect(parseDetailPage(html, 'https://esawebb.org/images/x/').download.url).toBe('https://esawebb.org/w/3840.jpg');
  });

  it('throws without a credit line or a size (the image could not be used or checked)', () => {
    expect(() => parseDetailPage('<h1>T</h1><th>Size:</th><td>1 x 1 px</td>', 'u')).toThrow(/credit/);
    expect(() => parseDetailPage('<div class="credit"><p>X</p></div>', 'u')).toThrow(/size/);
  });
});
