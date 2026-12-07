import { JOURNEY } from './config';

/**
 * Weighted progress ranges per stop (pure, no data files), so Node tools
 * such as the Playwright specs can import them too. selectors.js
 * re-exports both functions.
 */

const weightOf = (stop) => stop.weight ?? 1;

/**
 * [start, end) share of journey progress 0..1 for a stop, by weight. Ranges
 * are contiguous and cover 0..1 exactly (the last one ends at 1).
 */
export const stopRange = (id, journey = JOURNEY) => {
  const index = journey.findIndex((s) => s.id === id);
  if (index === -1) return undefined;
  const total = journey.reduce((sum, s) => sum + weightOf(s), 0);
  const before = journey.slice(0, index).reduce((sum, s) => sum + weightOf(s), 0);
  const end = index === journey.length - 1 ? 1 : (before + weightOf(journey[index])) / total;
  return [before / total, end];
};

/**
 * The stop for journey progress p (0 = Earth, 1 = Singularity). p is
 * clamped; an exact boundary belongs to the later stop, and p = 1 is the
 * last stop.
 */
export const progressToStop = (p, journey = JOURNEY) => {
  const clamped = Number.isNaN(p) ? 0 : Math.min(1, Math.max(0, p));
  for (let i = journey.length - 1; i >= 0; i--) {
    const [start] = stopRange(journey[i].id, journey);
    if (clamped >= start) return journey[i];
  }
  return journey[0];
};
