/**
 * Where gallery images come from (pure).
 *
 * SOURCES are the feeds the weekly robot reads. ESA/Webb and ESA/Hubble run
 * the same publishing system, so one feed parser and one page parser serve
 * both. Each site's "all images" feed is read and narrowed to its Picture
 * of the Month: as of December 2026 Webb's dedicated POTM feed is empty and
 * Hubble's stopped at its last Picture of the *Week* (Dec 2025), while the
 * all-images feeds carry the monthly pictures. Narrowing by id also keeps
 * out science-release charts, artist's concepts and banners.
 *
 * Gallery ids are prefixed with the telescope: both sites number their
 * monthly pictures potmYYMMx, so Webb's potm2611a and Hubble's potm2611a are
 * different images.
 */
const MONTHLY = /^potm\d{4}[a-z]$/;
const ESA_LICENSE = 'CC BY 4.0';
const NASA_LICENSE = 'Public domain (NASA); credit requested';

export const SOURCES = [
  {
    id: 'webb-potm',
    name: 'ESA/Webb Picture of the Month',
    telescope: 'webb',
    feed: 'https://esawebb.org/images/feed/',
    idPattern: MONTHLY,
    license: ESA_LICENSE,
  },
  {
    id: 'hubble-potm',
    name: 'ESA/Hubble Picture of the Month',
    telescope: 'hubble',
    feed: 'https://esahubble.org/images/feed/',
    idPattern: MONTHLY,
    license: ESA_LICENSE,
  },
];

/** The gallery id for a feed item: telescope-prefixed. */
export const galleryId = (telescope, itemId) => `${telescope}-${itemId}`;

/** A source's items from its parsed feed (parseFeed output), newest first. */
export const feedItems = (source, items) => items.filter((item) => source.idPattern.test(item.id));

const ESA_HOSTS = { 'esawebb.org': 'webb', 'esahubble.org': 'hubble' };

/**
 * A single image page the owner hands to add-image: which parser reads it,
 * which telescope took it, its licence and its gallery id.
 */
export const pageSource = (pageUrl) => {
  const url = new URL(pageUrl);
  if (url.protocol !== 'https:') throw new Error(`${pageUrl}: only https pages`);
  const host = url.hostname.replace(/^www\./, '');
  const esa = ESA_HOSTS[host] && url.pathname.match(/^\/images\/([a-z0-9-]+)\/?$/i);
  if (esa) return { parser: 'esa', telescope: ESA_HOSTS[host], license: ESA_LICENSE, id: galleryId(ESA_HOSTS[host], esa[1].toLowerCase()) };
  const nasa = host === 'science.nasa.gov' && url.pathname.match(/^\/asset\/(webb|hubble|roman)\/([a-z0-9-]+)\/?$/i);
  if (nasa) return { parser: 'nasa', telescope: nasa[1].toLowerCase(), license: NASA_LICENSE, id: galleryId(nasa[1].toLowerCase(), nasa[2].toLowerCase()) };
  throw new Error(`${pageUrl}: no parser for this page (ESA/Webb, ESA/Hubble or science.nasa.gov/asset/{webb,hubble,roman}/ pages only)`);
};
