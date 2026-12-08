import { JOURNEY } from '../../journey/config';

/**
 * The launch pad (pure), drawn side-on under the pad rocket. Shared by the 3D
 * Earth scene and the static Home scenery, so the switch from DOM to 3D is
 * seamless. Every shape is a polygon of [x, y] screen fractions (x of the
 * width, y of the height, from the top-left).
 *
 * From the top: hold-down clamps under the fin tips, the launch table the
 * engine bell rests on, the launch mount (two legs either side of the
 * exhaust opening), and the raised concrete hardstand, whose base sinks below the curved horizon so the whole
 * pad sits on the ground.
 *
 * Sizes are in screen heights (like the rocket, which is h of the screen
 * tall), so the pad keeps its proportions at any aspect.
 */

const PAD = JOURNEY.find((s) => s.id === 'home').rocket;

/** RocketSvg's 200 x 700 box: engine bell bottom at y 470, fin tips at y 452 and x 10 / 190. */
const svgY = (y) => PAD.y + (PAD.h * (y - 350)) / 700;
const svgDx = (dx) => (PAD.h * dx) / 700;
const NOZZLE = svgY(470);
const FIN_TIP = svgY(452);
const FIN_DX = svgDx(90);

/** The horizon: a circle 8 screen heights in radius, its top GROUND_TOP down the screen at the centre. */
export const GROUND_TOP = 0.875;
export const GROUND_RADIUS = 8;
export const groundY = (x, aspect) => {
  const dx = (x - 0.5) * aspect;
  return GROUND_TOP + GROUND_RADIUS - Math.sqrt(GROUND_RADIUS ** 2 - dx * dx);
};

/** The lattice tower's left edge and top (journey.css .scene__tower: left 81%). */
export const TOWER = { x: 0.81, top: 0.4125 };

const TABLE_Y = NOZZLE + 0.009;
const DECK_Y = 0.765; // top of the raised hardstand: the mount and tower stand here

const rect = (cx, hw, top, bottom) => [
  [cx - hw, top],
  [cx + hw, top],
  [cx + hw, bottom],
  [cx - hw, bottom],
];
const trapezoid = (cx, topHw, top, bottomHw, bottom) => [
  [cx - topHw, top],
  [cx + topHw, top],
  [cx + bottomHw, bottom],
  [cx - bottomHw, bottom],
];

/**
 * Pad polygons for a viewport aspect (width / height). With `toBottom` the
 * hardstand runs to the bottom of the screen (the static pad, whose ground
 * SVG is drawn over its base) instead of just below the horizon.
 */
export const padLayout = (aspect, { toBottom = false } = {}) => {
  const cx = PAD.x;
  const w = (screenHeights) => screenHeights / aspect; // a width in screen heights, as a width fraction
  const baseHw = w(0.36);
  const baseY = (x) => (toBottom ? 1 : groundY(x, aspect) + 0.012);
  const hardstand = [
    [cx - w(0.22), DECK_Y],
    [cx + w(0.22), DECK_Y],
    [cx + baseHw, baseY(cx + baseHw)],
    [cx - baseHw, baseY(cx - baseHw)],
  ];
  return {
    deckY: DECK_Y,
    hardstand,
    hardstandEdge: rect(cx, w(0.22), DECK_Y, DECK_Y + 0.004),
    mount: trapezoid(cx, w(0.06), TABLE_Y, w(0.085), DECK_Y),
    exhaust: trapezoid(cx, w(0.03), TABLE_Y + 0.014, w(0.052), DECK_Y),
    table: rect(cx, w(0.072), NOZZLE, TABLE_Y),
    tableEdge: rect(cx, w(0.072), NOZZLE, NOZZLE + 0.0025),
    clamps: [-1, 1].map((side) => rect(cx + side * w(FIN_DX), w(0.006), FIN_TIP - 0.004, NOZZLE)),
    lights: [
      [cx - w(0.088), DECK_Y - 0.006],
      [cx + w(0.088), DECK_Y - 0.006],
      [cx - w(0.2), DECK_Y - 0.004],
      [cx + w(0.2), DECK_Y - 0.004],
    ],
  };
};

/** The pad's colours: the site's navy palette, a shade apart so each part reads. */
export const PAD_COLORS = {
  hardstand: '#0a1020',
  edge: '#2c3b57',
  mount: '#141d2e',
  exhaust: '#070b16',
  table: '#1b263b',
  clamp: '#26344f',
  light: '#ffc27a',
};
