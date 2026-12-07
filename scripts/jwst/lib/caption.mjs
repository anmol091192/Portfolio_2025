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

/** The gallery caption: the description's first sentence, ≤ max characters. */
export const makeCaption = (html, max = 200) => trimToWord(firstSentence(stripHtml(html)), max);
