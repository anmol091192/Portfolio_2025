import { isTodo } from '../../../src/utils/isTodo.js';
import { TELESCOPES, getTelescope } from '../../../src/journey/telescopes.js';

/**
 * Everything wrong with a gallery, as readable strings ([] = valid). One
 * set of rules for the data-integrity test (src/data) and the monthly
 * robot's own tests, so the robot can never write a gallery the site's
 * test would reject. `exists(src)` says whether a public file is there.
 */
export const galleryProblems = (gallery, { exists }) => {
  const problems = [];
  const ids = gallery.images.map((img) => img.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length) problems.push(`duplicate image ids: ${[...new Set(dupes)].join(', ')}`);
  for (const [slot, id] of Object.entries(gallery.slots)) {
    if (!ids.includes(id)) problems.push(`slot ${slot} points at missing image ${id}`);
  }
  for (const id of gallery.pinned) {
    if (!ids.includes(id)) problems.push(`pinned image ${id} is missing`);
  }
  for (const img of gallery.images) {
    for (const src of [img.src, img.srcMobile].filter(Boolean)) {
      if (!exists(src)) problems.push(`${img.id}: file ${src} is missing`);
    }
    if (!img.credit) problems.push(`${img.id}: no credit`);
    else if (isTodo(img.credit)) problems.push(`${img.id}: credit is still a TODO`);
    if (!/^https:\/\//.test(img.sourceUrl ?? '')) problems.push(`${img.id}: sourceUrl must be https`);
    // One telescope, or a list for a composite (["webb", "hubble"]).
    const telescopes = [img.telescope ?? []].flat();
    if (telescopes.length === 0 || !telescopes.every(getTelescope)) {
      problems.push(`${img.id}: telescope must be one of ${Object.keys(TELESCOPES).join(', ')}`);
    }
  }
  return problems;
};
