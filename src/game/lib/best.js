/**
 * The visitor's best run, kept in their own browser only:
 * { score, chapter (0-based, furthest reached), won, time (seconds) }.
 */
export const BEST_KEY = 'ak01-flight-best';

const store = () => (typeof localStorage === 'undefined' ? null : localStorage);

export const readBest = (storage = store()) => {
  try {
    const v = JSON.parse(storage?.getItem(BEST_KEY) ?? 'null');
    return v && Number.isInteger(v.score) && v.score > 0 ? v : null;
  } catch {
    return null;
  }
};

/** Saves the run if it beats the best score; returns the best afterwards. */
export const recordRun = (run, storage = store()) => {
  const best = readBest(storage);
  if (!(run.score > 0) || (best && best.score >= run.score)) return best;
  const next = { score: run.score, chapter: run.chapter, won: run.won, time: run.time };
  try {
    storage?.setItem(BEST_KEY, JSON.stringify(next));
  } catch {
    // Private mode or storage full: the best just isn't remembered.
  }
  return next;
};
