import { bestOf, validateRun } from './score';

/**
 * The /api/highscore endpoint, independent of where it runs: the Netlify
 * Function gives it a Netlify Blobs store, the dev server an in-memory one.
 * A store is { get(): best | null, set(best) }.
 *
 * GET -> { best }. POST { score, time, won } -> { best, record } after
 * checking the run is possible (see validateRun).
 */
const MAX_BODY = 512;

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export const memoryStore = () => {
  let best = null;
  return { get: async () => best, set: async (next) => { best = next; } };
};

export const handleHighscore = async (request, store, now = new Date()) => {
  try {
    if (request.method === 'GET') return json(200, { best: (await store.get()) ?? null });
    if (request.method !== 'POST') return json(405, { error: 'method not allowed' });
    const text = await request.text();
    if (text.length > MAX_BODY) return json(413, { error: 'too large' });
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return json(400, { error: 'not JSON' });
    }
    const check = validateRun(body);
    if (!check.ok) return json(400, { error: check.reason });
    const current = (await store.get()) ?? null;
    const next = bestOf(current, check.run, now);
    const record = next !== current;
    if (record) await store.set(next);
    return json(200, { best: next, record });
  } catch {
    return json(503, { error: 'unavailable' });
  }
};
