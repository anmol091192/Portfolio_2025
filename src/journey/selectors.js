import { JOURNEY } from './config';
import GALLERY from '../data/jwstGallery.json';

/**
 * Pure lookups over the journey config and the image gallery. The data
 * arguments default to the real files; tests pass small fixtures instead.
 * Unknown ids return undefined rather than throwing, so a stale id in
 * content (or a gallery the monthly robot just rewrote) degrades to "no
 * image" instead of crashing the page.
 */

export const getStop = (id, journey = JOURNEY) => journey.find((s) => s.id === id);

export const getGalleryImage = (imageId, gallery = GALLERY) =>
  gallery.images.find((img) => img.id === imageId);

export const getSlotImage = (slot, gallery = GALLERY) => {
  const imageId = gallery.slots[slot];
  return imageId === undefined ? undefined : getGalleryImage(imageId, gallery);
};

export const getGalleryIndex = (imageId, gallery = GALLERY) => {
  const i = gallery.images.findIndex((img) => img.id === imageId);
  return i === -1 ? undefined : i;
};

const weightOf = (stop) => stop.weight ?? 1;

/**
 * [start, end) share of journey progress 0..1 for a stop, by weight. Ranges
 * are contiguous and cover 0..1 exactly (the last one ends at 1).
 */
export const stopRange = (id, journey = JOURNEY) => {
  const index = journey.findIndex((s) => s.id === id);
  if (index === -1) return undefined;
  const total = journey.reduce((sum, s) => sum + weightOf(s), 0);
  const before = journey.slice(0, index).reduce((sum, s) => sum + weightOf(s), 0);
  const end = index === journey.length - 1 ? 1 : (before + weightOf(journey[index])) / total;
  return [before / total, end];
};

/**
 * The stop for journey progress p (0 = Earth, 1 = Singularity). p is
 * clamped; an exact boundary belongs to the later stop, and p = 1 is the
 * last stop.
 */
export const progressToStop = (p, journey = JOURNEY) => {
  const clamped = Number.isNaN(p) ? 0 : Math.min(1, Math.max(0, p));
  for (let i = journey.length - 1; i >= 0; i--) {
    const [start] = stopRange(journey[i].id, journey);
    if (clamped >= start) return journey[i];
  }
  return journey[0];
};
