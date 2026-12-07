import { JOURNEY } from '../../journey/config';
import { progressToStop } from '../../journey/ranges';

const ORDER = ['earth', 'jwst', 'blackhole', 'singularity'];

/**
 * Scene layers to mount at journey progress p: the current stop's layer and
 * its neighbours', so a cross-fade always has both sides ready and nothing
 * further away costs memory. Returned in a fixed order (stable React keys).
 */
export const activeLayers = (p, journey = JOURNEY) => {
  const stop = progressToStop(p, journey);
  const i = journey.indexOf(stop);
  const set = new Set([journey[i - 1], stop, journey[i + 1]].filter(Boolean).map((s) => s.scene));
  return ORDER.filter((l) => set.has(l));
};
