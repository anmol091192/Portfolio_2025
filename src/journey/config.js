/**
 * The journey, in narrative order (Earth -> Singularity). Every 3D and DOM
 * piece reads this; `id`s must match SECTION_ORDER (a data-integrity test
 * enforces it).
 *
 * - label: rail label (shown uppercase); name: the section's plain name
 *   (flight plan, mobile bar, accessible names); sceneName: what a stop
 *   without a JWST image flies past.
 * - scene: which 3D layer is active for the stop.
 * - accent: UI accent; the ending (black hole onwards) turns gold.
 * - imageSlot: gallery slot whose image backs the stop (JWST stops only).
 * - weight: share of the journey's progress range. Home is two screens tall
 *   (launch pad + lift-off), so it gets twice the range of the other stops.
 * - rocket: anchor in normalised screen space (x, y from 0..1, origin top
 *   left), height as a fraction of the viewport height, roll in degrees.
 *   Rule 3 of the plan caps h at 0.40 desktop / 0.24 mobile so the rocket
 *   never dominates the content. `mobile` overrides it below 768px, where
 *   the rocket sits top-centre above the stacked content.
 */
export const JOURNEY = [
  {
    id: 'home',
    name: 'Earth',
    sceneName: 'THE LAUNCH PAD',
    label: 'EARTH',
    scene: 'earth',
    accent: 'blue',
    weight: 2,
    rocket: { x: 0.74, y: 0.62, h: 0.38, roll: 0 },
    mobile: { x: 0.5, y: 0.16, h: 0.22, roll: 0 },
    // Upper screen of Home: where the rocket is by the end of lift-off.
    liftoff: { x: 0.36, y: 0.46, h: 0.4, roll: 0 },
  },
  {
    id: 'about',
    name: 'About',
    label: 'ABOUT',
    scene: 'jwst',
    accent: 'blue',
    imageSlot: 'about',
    weight: 1,
    rocket: { x: 0.18, y: 0.42, h: 0.34, roll: 20 },
    mobile: { x: 0.5, y: 0.14, h: 0.2, roll: 12 },
  },
  {
    id: 'experience',
    name: 'Experience',
    label: 'EXPERIENCE',
    scene: 'jwst',
    accent: 'blue',
    imageSlot: 'experience',
    weight: 1,
    rocket: { x: 0.18, y: 0.44, h: 0.34, roll: 36 },
    mobile: { x: 0.5, y: 0.14, h: 0.2, roll: 20 },
  },
  {
    id: 'projects',
    name: 'Projects',
    label: 'PROJECTS',
    scene: 'jwst',
    accent: 'blue',
    imageSlot: 'projects',
    weight: 1,
    rocket: { x: 0.18, y: 0.42, h: 0.32, roll: 15 },
    mobile: { x: 0.5, y: 0.14, h: 0.2, roll: 8 },
  },
  {
    id: 'apps',
    name: 'Live Apps',
    label: 'LIVE APPS',
    scene: 'jwst',
    accent: 'blue',
    imageSlot: 'apps',
    weight: 1,
    rocket: { x: 0.18, y: 0.45, h: 0.32, roll: 25 },
    mobile: { x: 0.5, y: 0.14, h: 0.2, roll: 14 },
  },
  {
    id: 'certificates',
    name: 'Certificates',
    sceneName: 'EVENT HORIZON',
    label: 'CERTIFICATES',
    scene: 'blackhole',
    accent: 'gold',
    weight: 1,
    rocket: { x: 0.3, y: 0.34, h: 0.18, roll: -112 },
    mobile: { x: 0.5, y: 0.14, h: 0.14, roll: -112 },
  },
  {
    id: 'contact',
    name: 'Contact',
    sceneName: 'THE SINGULARITY',
    label: 'SINGULARITY',
    scene: 'singularity',
    accent: 'gold',
    weight: 1,
    rocket: { x: 0.18, y: 0.65, h: 0.12, roll: 48 },
    mobile: { x: 0.5, y: 0.12, h: 0.08, roll: 48 },
  },
];

/** Plan rule 3: the rocket takes at most this share of the viewport height. */
export const ROCKET_MAX_H = { desktop: 0.4, mobile: 0.24 };
