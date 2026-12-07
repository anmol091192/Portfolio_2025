import { JOURNEY } from './config';
import { progressToStop } from './ranges';
import { stopProgress } from '../three/lib/progress';

/**
 * The white flash between the black hole and the Singularity (~300 ms).
 * It plays once per forward entry: the visitor has to come from the second
 * half of the black hole stop ('near') into the Singularity ('after'). It
 * re-arms only after they go back before that ('before'), so wobbling
 * across the boundary does not strobe. A jump straight to the end (a deep
 * link, a rail click with instant scroll) skips 'near' and never flashes.
 * Never with reduced motion.
 */
export const FLASH_MS = 300;
export const FLASH_START = Object.freeze({ zone: 'before', armed: true });

export const flashZone = (p, journey = JOURNEY) => {
  const stop = progressToStop(p, journey);
  if (stop.scene === 'singularity') return 'after';
  if (stop.scene === 'blackhole' && stopProgress(p, stop.id, journey) >= 0.5) return 'near';
  return 'before';
};

export const flashStep = (state, zone, { reducedMotion = false } = {}) => {
  const armed = zone === 'before' ? true : state.armed;
  const fire = !reducedMotion && armed && state.zone === 'near' && zone === 'after';
  return { state: { zone, armed: armed && !fire }, fire };
};
