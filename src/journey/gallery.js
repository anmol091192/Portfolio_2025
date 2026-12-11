import { getTelescope } from './telescopes';

/** Step an index by delta through n items, wrapping both ways. */
export const stepIndex = (index, delta, n) => (n > 0 ? (((index + delta) % n) + n) % n : 0);

/** "02 / 06": the card's position label. */
export const galleryLabel = (index, n) => `${String(index + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;

/**
 * The card's telescope line, "Webb · Infrared", with the full name for the
 * tooltip; null when the image names no known telescope. A composite names
 * both ("telescope": ["webb", "hubble"]).
 */
export const telescopeLine = (image) => {
  const ids = [image?.telescope ?? []].flat();
  const ts = ids.map(getTelescope);
  if (ts.length === 0 || ts.some((t) => !t)) return null;
  const join = (key) => ts.map((t, i) => (i === 0 || key !== 'light' ? t[key] : t[key].toLowerCase())).join(' & ');
  return { text: `${join('label')} · ${join('light')}`, title: join('name') };
};
