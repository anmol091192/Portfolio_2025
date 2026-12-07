/**
 * Texture repeat/offset that make an image cover a viewport like CSS
 * `object-fit: cover`, centred on the image's focal point (x, y from the
 * top-left, 0..1) so the 3D backdrop frames each photo the way the static
 * <img> does. `zoom` > 1 crops further around the focal point (the slow
 * dolly) and never samples outside the texture.
 */
export const coverUv = (viewAspect, imageAspect, focal = { x: 0.5, y: 0.5 }, zoom = 1) => {
  let rx = 1;
  let ry = 1;
  if (viewAspect > imageAspect) ry = imageAspect / viewAspect;
  else rx = viewAspect / imageAspect;
  rx /= zoom;
  ry /= zoom;
  const clamp = (v, max) => Math.min(max, Math.max(0, v));
  // UV v runs bottom-up (flipY), focal y runs top-down.
  const ox = clamp((focal.x ?? 0.5) - rx / 2, 1 - rx);
  const oy = clamp(1 - (focal.y ?? 0.5) - ry / 2, 1 - ry);
  return { repeat: [rx, ry], offset: [ox, oy] };
};
