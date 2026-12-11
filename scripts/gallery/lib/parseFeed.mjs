import { XMLParser } from 'fast-xml-parser';
import { stripHtml } from './caption.mjs';

/**
 * The ESA/Webb Picture of the Month RSS feed -> items (pure).
 *
 * Shape of the live feed (scripts/jwst/__fixtures__/potm-feed.xml):
 *   <item><title>…</title><link>https://esawebb.org/images/potm2611a/</link>
 *   <description>potm2611 - …</description><pubDate>RFC 822</pubDate>
 *   <enclosure type="image/jpeg" url="…"/></item>
 * The description is only "id - title"; the real text is on the detail page.
 *
 * Returns [{ id, title, link, pubDate (ISO), description }], newest first.
 * Items that are not image pages (videos, anything without an
 * /images/<id>/ link) are dropped. Throws on input that isn't an RSS feed,
 * so a broken fetch fails the run instead of looking like "nothing new".
 */
const IMAGE_LINK = /\/images\/([a-z0-9]+)\/?$/i;

export const parseFeed = (xml) => {
  const doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '' }).parse(String(xml ?? ''));
  const channel = doc?.rss?.channel;
  if (!channel) throw new Error('POTM feed: not an RSS document (no rss > channel)');
  const raw = channel.item ? [].concat(channel.item) : [];
  return raw
    .map((item) => {
      const link = String(item.link ?? '').trim();
      const match = link.match(IMAGE_LINK);
      const date = new Date(item.pubDate);
      if (!match || Number.isNaN(date.getTime())) return null;
      return {
        id: match[1],
        title: stripHtml(String(item.title ?? '')),
        link,
        pubDate: date.toISOString(),
        description: stripHtml(String(item.description ?? '')),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.pubDate.localeCompare(a.pubDate));
};
