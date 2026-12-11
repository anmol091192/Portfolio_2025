/**
 * Flight to infinity: the look of each chapter (pure). Colours are linear
 * 0..1 RGB for the shaders, in the site's palette: navy and blue through
 * the Solar System, violet and black between the galaxies, gold and ember
 * at TON 618.
 *
 * - top/bottom: the background gradient; haze/hazeAmount: nebula clouds.
 * - band: the Milky Way's band; sun: how bright the Sun is ahead (only in
 *   the asteroid belt: past it we fly away from the Sun).
 * - stars: star colour; galaxies: how strongly distant galaxies dot the sky.
 */
const hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

const sky = (o) => ({
  top: hex(o.top),
  bottom: hex(o.bottom),
  haze: hex(o.haze),
  hazeAmount: o.hazeAmount,
  band: o.band,
  sun: o.sun,
  stars: hex(o.stars),
  galaxies: o.galaxies,
});

export const SKIES = {
  asteroids: sky({ top: '#0d1f3d', bottom: '#05080f', haze: '#3a78c9', hazeAmount: 0.42, band: 0.35, sun: 1, stars: '#e6eeff', galaxies: 0 }),
  planets: sky({ top: '#0a1c30', bottom: '#04070d', haze: '#2a8fb0', hazeAmount: 0.36, band: 0.45, sun: 0, stars: '#e0f2ff', galaxies: 0 }),
  andromeda: sky({ top: '#100d28', bottom: '#030309', haze: '#4b3b9a', hazeAmount: 0.3, band: 0.15, sun: 0, stars: '#efeaff', galaxies: 1 }),
  galaxies: sky({ top: '#0c0a1c', bottom: '#020207', haze: '#3a2f73', hazeAmount: 0.24, band: 0, sun: 0, stars: '#f5efff', galaxies: 1 }),
  ton618: sky({ top: '#1e0b06', bottom: '#050202', haze: '#8a2e12', hazeAmount: 0.32, band: 0, sun: 0, stars: '#ffe6cc', galaxies: 0.4 }),
  end: sky({ top: '#3a2a14', bottom: '#0d0805', haze: '#ffcf8a', hazeAmount: 0.45, band: 0, sun: 0, stars: '#fff6e8', galaxies: 0 }),
};

/** The UI accent per chapter; blue unless listed. */
export const ACCENT = { ton618: 'gold' };

const CROSSFADE_S = 3;
const mix = (a, b, t) => {
  const out = {};
  for (const k of Object.keys(a)) out[k] = Array.isArray(a[k]) ? a[k].map((v, i) => v + (b[k][i] - v) * t) : a[k] + (b[k] - a[k]) * t;
  return out;
};

/** The sky `t` seconds into chapter `index` (blending in from the chapter before), or the end sky. */
export const skyAt = (ids, index, t, won = false) => {
  if (won) return SKIES.end;
  const current = SKIES[ids[index]];
  if (index === 0 || t >= CROSSFADE_S) return current;
  const x = Math.max(0, t) / CROSSFADE_S;
  return mix(SKIES[ids[index - 1]], current, x * x * (3 - 2 * x));
};
