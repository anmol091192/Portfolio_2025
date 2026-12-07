/** Step an index by delta through n items, wrapping both ways. */
export const stepIndex = (index, delta, n) => (n > 0 ? (((index + delta) % n) + n) % n : 0);

/** "JWST 02 / 06": the card's position label. */
export const galleryLabel = (index, n) =>
  `JWST ${String(index + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
