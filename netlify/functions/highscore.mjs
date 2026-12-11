import { getStore } from '@netlify/blobs';
import { handleHighscore } from '../../src/game/lib/highscoreHandler.js';

/**
 * Flight to infinity: the best score of every visitor, kept in a Netlify
 * Blobs store. The logic (and the check that a run is possible) lives in
 * src/game/lib/highscoreHandler.js, shared with the dev server.
 */
const KEY = 'world-best';

export default async (request) => {
  const blobs = getStore({ name: 'flight-to-infinity', consistency: 'strong' });
  const store = {
    get: () => blobs.get(KEY, { type: 'json' }),
    set: (best) => blobs.setJSON(KEY, best),
  };
  return handleHighscore(request, store);
};

export const config = { path: '/api/highscore' };
