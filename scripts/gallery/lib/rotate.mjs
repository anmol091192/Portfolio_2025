/**
 * Puts a new image into the gallery (pure; returns a new gallery).
 *
 * - Slot: the slot whose current image is the oldest (addedAt) and not
 *   pinned; ties go to the slot order in the gallery. If every slot is
 *   pinned, the image only joins the pool (the ‹ › arrows still show it).
 * - Pool: at most `max` images. The oldest images go first, but never a
 *   pinned image, one that fills a slot, or the new one. Their files are
 *   returned for deletion unless another remaining image still uses them.
 * - Adding an id that is already there changes nothing (idempotent).
 * - `slot` (add-image's --slot) names the slot instead; `pin` pins the new
 *   image so the robot never rotates it out.
 *
 * Returns { gallery, slot, replaced, removed, filesToDelete, changed }.
 */
export const MAX_IMAGES = 12;

const byAge = (a, b) => String(a.addedAt).localeCompare(String(b.addedAt));

export const rotate = (gallery, entry, { max = MAX_IMAGES, today, slot, pin = false } = {}) => {
  if (gallery.images.some((img) => img.id === entry.id)) {
    return { gallery, slot: null, replaced: null, removed: [], filesToDelete: [], changed: false };
  }
  if (slot !== undefined && !Object.hasOwn(gallery.slots, slot)) {
    throw new Error(`unknown slot "${slot}" (slots: ${Object.keys(gallery.slots).join(', ')})`);
  }
  const pinned = new Set(gallery.pinned);
  const images = [...gallery.images, entry];
  const find = (id) => images.find((img) => img.id === id);

  const slotOrder = Object.keys(gallery.slots);
  const open = slotOrder
    .filter((s) => !pinned.has(gallery.slots[s]))
    .map((s, i) => ({ slot: s, i, image: find(gallery.slots[s]) }))
    .sort((a, b) => byAge(a.image ?? {}, b.image ?? {}) || a.i - b.i);
  const target = slot ?? open[0]?.slot ?? null;
  const slots = target ? { ...gallery.slots, [target]: entry.id } : { ...gallery.slots };
  if (pin) pinned.add(entry.id);

  const keep = new Set([...pinned, ...Object.values(slots), entry.id]);
  const removable = images.filter((img) => !keep.has(img.id)).sort(byAge);
  const removed = removable.slice(0, Math.max(0, images.length - max));
  const removedIds = new Set(removed.map((img) => img.id));
  const remaining = images.filter((img) => !removedIds.has(img.id));

  const stillUsed = new Set(remaining.flatMap((img) => [img.src, img.srcMobile]).filter(Boolean));
  const filesToDelete = [...new Set(removed.flatMap((img) => [img.src, img.srcMobile]).filter(Boolean))].filter(
    (f) => !stillUsed.has(f)
  );

  return {
    gallery: { ...gallery, updatedAt: today ?? gallery.updatedAt, slots, pinned: [...pinned], images: remaining },
    slot: target,
    replaced: target ? gallery.slots[target] : null,
    removed: removed.map((img) => img.id),
    filesToDelete,
    changed: true,
  };
};
