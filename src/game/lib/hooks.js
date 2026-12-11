/**
 * Test-only URL hooks for the game (dev and e2e builds, never production,
 * like the journey's ?p= and ?freeze): `?chapter=<1..N>` starts the flight
 * at that chapter and `?god` turns collisions off, so every chapter can be
 * looked at and screenshotted without playing the ones before it.
 */
export const readGameHooks = (search, enabled, total) => {
  if (!enabled) return { chapter: null, god: false };
  const params = new URLSearchParams(search);
  const n = Number(params.get('chapter'));
  return {
    chapter: Number.isInteger(n) && n >= 1 && n <= total ? n - 1 : null,
    god: params.has('god'),
  };
};
