/** Starfield data (pure). Seeded so every frame and screenshot is the same sky. */

/** Small, fast seeded PRNG; returns floats in [0, 1). */
export const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * `count` stars as a flat xyz array on a slab at `depth`. The slab is taller
 * than it is wide because the camera travels vertically through it.
 */
export const starPositions = (count, seed, depth, { spread = 60, height = 3, depthJitter = 4 } = {}) => {
  const rand = mulberry32(seed);
  const out = new Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    out[i * 3] = (rand() * 2 - 1) * spread;
    out[i * 3 + 1] = (rand() * 2 - 1) * spread * height;
    out[i * 3 + 2] = depth + (rand() * 2 - 1) * depthJitter;
  }
  return out;
};

/**
 * How many of a layer's stars to draw: 15% at Earth (the sky is still lit),
 * rising to all of them by the middle of the journey (deep space).
 */
export const visibleStars = (total, p) => {
  const t = Math.min(1, Math.max(0, p / 0.6));
  return Math.round(total * (0.15 + 0.85 * t));
};
