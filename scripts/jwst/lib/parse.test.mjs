// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseFeed } from './parseFeed.mjs';
import { parseDetailPage } from './parseDetailPage.mjs';

const fixture = (name) => readFileSync(new URL(`../__fixtures__/${name}`, import.meta.url), 'utf8');
const rss = (items) => `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${items}</channel></rss>`;

describe('parseFeed (live feed fixture)', () => {
  const items = parseFeed(fixture('potm-feed.xml'));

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
  const page = parseDetailPage(fixture('potm2611a.html'), 'https://esawebb.org/images/potm2611a/');

  it('reads the credit line verbatim', () => {
    expect(page.credit).toBe('ESA/Webb, NASA & CSA, M. Reiter');
    const other = parseDetailPage(fixture('potm2610a.html'), 'https://esawebb.org/images/potm2610a/');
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
