/**
 * Render quality (pure). The tier is chosen once from device signals and can
 * only be lowered later by a measured frame rate.
 *
 * Why not drei's PerformanceMonitor: the canvas renders on demand (only
 * while scrolling or animating), so frame timestamps include idle gaps and
 * PerformanceMonitor would read every pause as a slow device. fpsSampler
 * below averages consecutive active frames only.
 */

/** signals: { cores, memory (GB, missing on Safari/Firefox), width (px), fps } */
export const pickTier = ({ cores, memory, width, fps } = {}) => {
  if (fps !== undefined && fps < 30) return 'low';
  const c = cores ?? 4;
  if (c <= 2 || (memory !== undefined && memory <= 2)) return 'low';
  const phone = width !== undefined && width < 768;
  if (phone) return c >= 6 && (memory === undefined || memory >= 4) ? 'medium' : 'low';
  if (fps !== undefined && fps < 50) return 'medium';
  if (c >= 8 && (memory === undefined || memory >= 8) && (width === undefined || width >= 1024)) return 'high';
  return 'medium';
};

const SETTINGS = {
  high: { particleScale: 1, postprocessing: true, blackHoleScale: 1, blur: true },
  medium: { particleScale: 0.75, postprocessing: true, blackHoleScale: 1, blur: false },
  low: { particleScale: 0.5, postprocessing: false, blackHoleScale: 0.5, blur: false },
};

export const tierSettings = (tier) => SETTINGS[tier] || SETTINGS.medium;

/**
 * Collects frame deltas (seconds) and returns the average fps once `size`
 * consecutive active frames are in; gaps over 0.25 s (idle) reset nothing
 * and are skipped.
 */
export const fpsSampler = (size = 60) => {
  const deltas = [];
  return {
    add(dt) {
      if (!(dt > 0) || dt > 0.25) return undefined;
      deltas.push(dt);
      if (deltas.length < size) return undefined;
      const avg = deltas.reduce((a, b) => a + b, 0) / deltas.length;
      deltas.length = 0;
      return 1 / avg;
    },
  };
};
