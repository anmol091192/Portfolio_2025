/**
 * Text helpers for the gallery entry (pure). ESA/Webb pages are HTML, so
 * every string that reaches the site goes through stripHtml first.
 */

const NAMED = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  deg: '°',
};

/** Decodes HTML entities: named (common ones), decimal and hex. */
export const decodeEntities = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return NAMED[code.toLowerCase()] ?? m;
  });

/**
 * HTML -> plain text: <br> becomes a newline, other tags go, entities are
 * decoded and runs of spaces collapse (newlines are kept).
 */
export const stripHtml = (html = '') =>
  decodeEntities(
    String(html)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]*>/g, '')
  )
    .replace(/[ \t\r\f\v\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();

/** The first sentence of plain text (ends at . ! or ? before a capital). */
export const firstSentence = (text) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  const m = flat.match(/^.+?[.!?](?=\s+["“‘(]?[A-Z0-9]|$)/);
  return m ? m[0] : flat;
};

/** Cuts text to at most `max` characters at a word boundary, with an ellipsis. */
export const trimToWord = (text, max) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;:–—-]+$/, '')}…`;
};

/** Plain text -> its sentences, in order (the same rule as firstSentence). */
export const sentences = (text) => {
  const out = [];
  let rest = text.replace(/\s+/g, ' ').trim();
  while (rest) {
    const s = firstSentence(rest);
    out.push(s);
    rest = rest.slice(s.length).trim();
  }
  return out;
};

// Sentences about the release, not the object: "Today’s ESA/Hubble Picture
// of the Month gives us…", "Previous images from this part of the sky…".
const ABOUT_THE_RELEASE = /\bPicture of the (Month|Week)\b|^(Previous|Earlier) (images|pictures|views)\b/i;

/**
 * The gallery caption: the description's first sentence about the object
 * itself (else its first sentence), ≤ max characters.
 */
export const makeCaption = (html, max = 200) => {
  const all = sentences(stripHtml(html));
  return trimToWord(all.find((s) => !ABOUT_THE_RELEASE.test(s)) ?? all[0] ?? '', max);
};
