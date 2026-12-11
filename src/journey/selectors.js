import { JOURNEY } from './config';
import GALLERY from '../data/spaceGallery.json';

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

export { stopRange, progressToStop } from './ranges';
