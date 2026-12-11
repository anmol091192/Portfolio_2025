import { JOURNEY } from './config';
import { getSlotImage } from './selectors';
import GALLERY from '../data/spaceGallery.json';

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * "Cosmic Cliffs – Carina Nebula" -> "Cosmic Cliffs"; "Cat’s Paw Nebula
 * (NGC 6334)" -> "Cat’s Paw Nebula". The flight plan has room for the
 * common name only.
 */
export const shortTitle = (title = '') => title.split(/\s[–—-]\s|\s\(/)[0].trim();

/**
 * The Flight plan list on the lift-off screen: every stop after Earth with
 * what it flies past (the slot's current gallery image, or the rendered
 * scene's name). Reading the gallery means it stays right when the monthly
 * robot swaps an image.
 */
export const flightPlan = (journey = JOURNEY, gallery = GALLERY) =>
  journey.slice(1).map((stop, i) => {
    const image = stop.imageSlot ? getSlotImage(stop.imageSlot, gallery) : undefined;
    return {
      id: stop.id,
      number: pad2(i + 1),
      name: stop.name,
      accent: stop.accent,
      destination: image ? shortTitle(image.title) : stop.sceneName || '',
    };
  });

/** Eyebrow above a section heading: "STAGE 2 · EXPERIENCE", "FINAL STOP · …". */
export const stageEyebrow = (id, journey = JOURNEY) => {
  const index = journey.findIndex((s) => s.id === id);
  if (index === -1) return '';
  const stop = journey[index];
  if (index === journey.length - 1) return `FINAL STOP · ${stop.sceneName || stop.label}`;
  if (index === 0) return 'STAGE 0 · LIFT-OFF';
  return `STAGE ${index} · ${stop.label}`;
};
