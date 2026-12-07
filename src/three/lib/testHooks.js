/**
 * Test-only URL hooks (plan §5): `?p=<0..1>` pins journey progress and
 * `?freeze` stops every clock, so WebGL screenshots are deterministic, and
 * `?debug` outlines the rocket's box and the text boxes it must avoid.
 * Production builds pass enabled = false and ignore them.
 */
export const readTestHooks = (search, enabled) => {
  if (!enabled) return { p: null, freeze: false, debug: false };
  const params = new URLSearchParams(search);
  const raw = params.get('p');
  const n = raw === null || raw.trim() === '' ? NaN : Number(raw);
  return {
    p: Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null,
    freeze: params.has('freeze'),
    debug: params.has('debug'),
  };
};

/** Hooks are on in dev and the e2e build, never in production. */
export const TEST_HOOKS_ENABLED = import.meta.env.MODE !== 'production';
