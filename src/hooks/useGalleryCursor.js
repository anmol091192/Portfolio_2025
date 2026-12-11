import { useState } from 'react';
import GALLERY from '../data/spaceGallery.json';
import { getGalleryIndex } from '../journey/selectors';
import { stepIndex } from '../journey/gallery';

/**
 * Which gallery image a JWST stop is showing. Starts on the slot's image;
 * ‹ › on the Now Passing card step through the whole gallery, and the
 * section's backdrop follows (Phase 7 makes the 3D backdrop follow too).
 */
const useGalleryCursor = (slot, gallery = GALLERY) => {
  const images = gallery.images;
  const [index, setIndex] = useState(() => getGalleryIndex(gallery.slots[slot], gallery) ?? 0);
  return {
    images,
    index,
    image: images[index],
    prev: () => setIndex((i) => stepIndex(i, -1, images.length)),
    next: () => setIndex((i) => stepIndex(i, 1, images.length)),
  };
};

export default useGalleryCursor;
