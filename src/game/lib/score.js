import { CHAPTER_RULES } from './route';

/**
 * Flight to infinity: scoring (pure), shared by the game and the high
 * score endpoint (netlify/functions/highscore.mjs), so the server can tell
 * a real score from a made-up one without trusting the browser.
 *
 * - perUnit: points per world unit flown (the farther, the more);
 * - dodge: per hazard flown past;
 * - finish: for reaching TON 618, plus `shield` per shield left.
 */
export const SCORE = { perUnit: 0.1, dodge: 10, finish: 1000, shield: 250, shields: 3 };

/** The most a perfect run could score: every unit flown, every hazard dodged, all shields kept. */
export const maxScore = (rules = CHAPTER_RULES) => {
  let total = SCORE.finish + SCORE.shields * SCORE.shield;
  for (const r of Object.values(rules)) {
    total += r.speed[1] * r.duration * SCORE.perUnit;
    total += Math.ceil(r.rate[1] * r.duration * 1.5) * SCORE.dodge; // generous: jitter can bunch spawns
    total += 20 * SCORE.dodge; // named objects
  }
  return Math.ceil(total);
};

const MAX = maxScore();
/** Points a second can earn at most (fastest speed, a dodge every frame of a busy spell). */
const MAX_RATE = Math.max(...Object.values(CHAPTER_RULES).map((r) => r.speed[1] * SCORE.perUnit + r.rate[1] * 1.5 * SCORE.dodge));

/**
 * Checks a submitted run { score, time, won }. Returns { ok: true, run }
 * with clean values, or { ok: false, reason }.
 */
export const validateRun = (body) => {
  if (!body || typeof body !== 'object') return { ok: false, reason: 'no run' };
  const { score, time, won } = body;
  if (!Number.isInteger(score) || score <= 0) return { ok: false, reason: 'score must be a positive whole number' };
  if (!Number.isFinite(time) || time <= 0 || time > 3600) return { ok: false, reason: 'time out of range' };
  if (score > MAX) return { ok: false, reason: 'score above the maximum' };
  const bonus = won ? SCORE.finish + SCORE.shields * SCORE.shield : 0;
  if (score > time * MAX_RATE + bonus) return { ok: false, reason: 'score too high for the time flown' };
  return { ok: true, run: { score, time: Math.round(time * 10) / 10, won: Boolean(won) } };
};

/** The best after a run: the run if it beats `current` (null when there is none). */
export const bestOf = (current, run, now = new Date()) =>
  !current || run.score > current.score ? { score: run.score, won: run.won, at: now.toISOString().slice(0, 10) } : current;
