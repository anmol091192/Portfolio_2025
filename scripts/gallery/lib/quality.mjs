/**
 * Will this image look sharp everywhere the site shows it? (pure)
 *
 * Every photo stop fills the screen like CSS `object-fit: cover`: the
 * static <img> and the 3D backdrop both crop the image to the screen's
 * shape around its focal point. So what matters isn't the image's size on
 * its own but how much each layout has to enlarge what's left after that
 * crop. The script writes two files per image:
 *
 * - desktop: the whole image, fitted inside 2048×2048 (the WebGL texture
 *   budget). Desktop, ultrawide and the 3D backdrop on every screen use it.
 * - mobile: a 9:16 portrait crop around the focal point, at most 1080 wide.
 *   The static page loads it on portrait screens (<picture> with
 *   max-aspect-ratio 4/5), so a phone isn't handed a small landscape file
 *   that it then has to blow up three times to fill a tall screen.
 *
 * Each layout is the device-pixel box to cover and the most enlargement it
 * takes before the photo looks soft behind the scrim.
 */
export const TEXTURE_MAX = 2048;
export const MOBILE_MAX_WIDTH = 1080;
export const MOBILE_ASPECT = 9 / 16;

export const LAYOUTS = [
  { id: 'desktop', label: 'desktop 1920×1080', w: 1920, h: 1080, max: 1.15, variant: 'desktop' },
  { id: 'ultrawide', label: 'ultrawide 2560×1080', w: 2560, h: 1080, max: 1.35, variant: 'desktop' },
  { id: 'tablet', label: 'tablet 820×1180 @1.5x', w: 1230, h: 1770, max: 1.6, variant: 'mobile' },
  { id: 'phone', label: 'phone 390×844 @2x', w: 780, h: 1688, max: 1.6, variant: 'mobile' },
  // The canvas renders at up to 1.75× device pixels (JourneyCanvas dpr).
  { id: 'phone-3d', label: 'phone (3D) 390×844 @1.75x', w: 683, h: 1477, max: 1.6, variant: 'desktop' },
];

const scaleTo = (width, height, s) => ({ width: Math.round(width * s), height: Math.round(height * s) });

/** The desktop file: the whole image inside TEXTURE_MAX², never enlarged. */
export const desktopSize = (width, height) => scaleTo(width, height, Math.min(1, TEXTURE_MAX / Math.max(width, height)));

/**
 * The part of the original the mobile file is cut from: a 9:16 column
 * centred on the focal point (clamped inside the image), or the whole image
 * when it is already narrower than 9:16.
 */
export const cropBox = (width, height, focal = { x: 0.5, y: 0.5 }) => {
  const w = Math.min(width, Math.round(height * MOBILE_ASPECT));
  const left = Math.min(width - w, Math.max(0, Math.round((focal.x ?? 0.5) * width - w / 2)));
  return { left, top: 0, width: w, height };
};

/** The mobile file's size: the crop, at most MOBILE_MAX_WIDTH wide. */
export const mobileSize = (width, height) => {
  const crop = cropBox(width, height);
  return scaleTo(crop.width, crop.height, Math.min(1, MOBILE_MAX_WIDTH / crop.width));
};

const round2 = (v) => Math.round(v * 100) / 100;

/**
 * What a desktop visitor actually sees of the photo: the 16:9 cover crop
 * around the focal point, then its left 40% (the rocket's side; the right
 * side sits under the content panel and its scrim). In the pixel space of
 * the given width × height, e.g. analyse()'s thumbnail.
 */
export const DESKTOP_ASPECT = 16 / 9;
export const WINDOW_SHARE = 0.4;

export const desktopWindow = (width, height, focal = { x: 0.5, y: 0.5 }) => {
  const cw = width / height > DESKTOP_ASPECT ? Math.round(height * DESKTOP_ASPECT) : width;
  const ch = width / height > DESKTOP_ASPECT ? height : Math.round(width / DESKTOP_ASPECT);
  const left = Math.min(width - cw, Math.max(0, Math.round((focal.x ?? 0.5) * width - cw / 2)));
  const top = Math.min(height - ch, Math.max(0, Math.round((focal.y ?? 0.5) * height - ch / 2)));
  return { left, top, width: Math.round(cw * WINDOW_SHARE), height: ch };
};

/** The focal point within the portrait crop: the portrait file's object-position. */
export const focalInCrop = (width, height, focal = { x: 0.5, y: 0.5 }) => {
  const crop = cropBox(width, height, focal);
  const x = ((focal.x ?? 0.5) * width - crop.left) / crop.width;
  return { x: round2(Math.min(1, Math.max(0, x))), y: focal.y ?? 0.5 };
};

/** Per layout: how much it enlarges the file it loads, and whether that's sharp enough. */
export const fitReport = (width, height) => {
  const files = { desktop: desktopSize(width, height), mobile: mobileSize(width, height) };
  return LAYOUTS.map((layout) => {
    const file = files[layout.variant];
    const upscale = round2(Math.max(layout.w / file.width, layout.h / file.height));
    return { ...layout, upscale, ok: upscale <= layout.max };
  });
};

/** Why the image would look soft somewhere ([] = sharp on every layout). */
export const qualityReasons = (width, height) =>
  fitReport(width, height)
    .filter((r) => !r.ok)
    .map((r) => `soft on ${r.label}: ${r.upscale.toFixed(2)}× upscale (limit ${r.max.toFixed(2)}×)`);
