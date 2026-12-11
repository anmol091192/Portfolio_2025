/**
 * The best score of every visitor, from /api/highscore (a Netlify Function;
 * a dev middleware locally). Everything here fails quietly: offline, slow
 * or broken, the game just doesn't show a world best.
 */
export const ENDPOINT = '/api/highscore';
const TIMEOUT_MS = 4000;

const defaultFetch = () => (typeof fetch === 'function' ? fetch : undefined);

const cleanBest = (b) =>
  b && Number.isInteger(b.score) && b.score > 0 ? { score: b.score, won: Boolean(b.won), at: typeof b.at === 'string' ? b.at : '' } : null;

const request = async (init, { fetch: f = defaultFetch(), timeout = TIMEOUT_MS } = {}) => {
  if (typeof f !== 'function') return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await f(ENDPOINT, { ...init, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

/** The world best { score, won, at }, or null. */
export const fetchWorldBest = async (options) => cleanBest((await request({ method: 'GET' }, options))?.best);

/** Sends a finished run; returns { best, record } or null. */
export const submitRun = async ({ score, time, won }, options) => {
  if (!(score > 0)) return null;
  const body = await request(
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ score, time: Math.round(time * 10) / 10, won }) },
    options
  );
  return body ? { best: cleanBest(body.best), record: body.record === true } : null;
};
