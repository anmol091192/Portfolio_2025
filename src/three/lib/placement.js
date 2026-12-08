import { JOURNEY } from '../../journey/config';
import { stopRange } from '../../journey/ranges';

/**
 * Where the 3D rocket sits (pure). An anchor is { x, y, h, roll } in
 * normalised screen space, exactly like the static rocket's CSS box: a
 * 200×700 box (hull plus flame) centred on (x, y), h of the viewport tall,
 * rotated by roll degrees clockwise. Using the same box for both rockets
 * means one "never covers text" test guards them both.
 */

export const BOX_ASPECT = 200 / 700;
export const DESKTOP_MIN_WIDTH = 1024; // below this the layout stacks and the static rocket is used
const DEG = Math.PI / 180;

export const worldHeight = (fov, distance) => 2 * distance * Math.tan((fov * DEG) / 2);

export const screenToWorld = ({ x, y }, aspect, fov, distance) => {
  const h = worldHeight(fov, distance);
  return { wx: (x - 0.5) * h * aspect, wy: (0.5 - y) * h };
};

export const worldToScreen = ({ wx, wy }, aspect, fov, distance) => {
  const h = worldHeight(fov, distance);
  return { x: wx / (h * aspect) + 0.5, y: 0.5 - wy / h };
};

/** Interpolate angles (degrees) the short way round. */
export const lerpAngle = (a, b, t) => {
  const d = ((((b - a) % 360) + 540) % 360) - 180;
  return a + d * t;
};

const smooth = (t) => t * t * (3 - 2 * t);

/**
 * The anchors along the journey: the launch pad at p = 0, lift-off at the
 * point where Home's upper screen is centred, and every other stop at the
 * middle of its range. Between keyframes the rocket eases, so it rests at
 * each stop and glides between them.
 */
export const LIFTOFF_AT = 2 / 3; // of Home's range: its upper screen is centred there
export const IGNITION_AT = 0.05; // of Home's range: liftoff.js TAKEOFF.start
/**
 * How much idle motion (bob, sway, slow spin, pointer tilt) the rocket has at
 * journey progress p, 0..1. A rocket bolted to the pad doesn't drift, so it
 * is 0 until ignition, eases in during the climb and is full from lift-off on.
 */
export const idleMotion = (p, journey = JOURNEY) => {
  const [a, b] = stopRange('home', journey);
  const t = Math.min(1, Math.max(0, (p - (a + (b - a) * IGNITION_AT)) / ((b - a) * (LIFTOFF_AT - IGNITION_AT))));
  return t * t * (3 - 2 * t);
};

export const rocketKeyframes = (journey = JOURNEY, mode = 'desktop') => {
  const pick = (stop) => (mode === 'mobile' ? stop.mobile || stop.rocket : stop.rocket);
  const frames = [];
  for (const stop of journey) {
    const [a, b] = stopRange(stop.id, journey);
    if (stop.id === 'home') {
      frames.push({ key: 'pad', p: 0, anchor: pick(stop) });
      // On the pad until ignition (liftoff.js TAKEOFF.start).
      frames.push({ key: 'pad-hold', p: a + (b - a) * IGNITION_AT, anchor: pick(stop) });
      if (stop.liftoff) frames.push({ key: 'liftoff', p: a + (b - a) * LIFTOFF_AT, anchor: stop.liftoff });
    } else {
      frames.push({ key: stop.id, p: (a + b) / 2, anchor: pick(stop) });
    }
  }
  return frames;
};

export const lerpAnchor = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  h: a.h + (b.h - a.h) * t,
  roll: lerpAngle(a.roll, b.roll, t),
});

/** The anchor at journey progress p, plus the two keyframes around it. */
export const anchorAt = (p, frames) => {
  if (p <= frames[0].p) return { ...frames[0].anchor, from: frames[0], to: frames[0], t: 0 };
  for (let i = 1; i < frames.length; i += 1) {
    const from = frames[i - 1];
    const to = frames[i];
    if (p <= to.p) {
      const t = smooth((p - from.p) / (to.p - from.p));
      return { ...lerpAnchor(from.anchor, to.anchor, t), from, to, t };
    }
  }
  const last = frames[frames.length - 1];
  return { ...last.anchor, from: last, to: last, t: 0 };
};

/** Axis-aligned screen box (px) of the rotated rocket box. */
export const rocketScreenBox = (anchor, { width, height }) => {
  const bh = anchor.h * height;
  const bw = bh * BOX_ASPECT;
  const r = anchor.roll * DEG;
  const w = Math.abs(bw * Math.cos(r)) + Math.abs(bh * Math.sin(r));
  const h = Math.abs(bw * Math.sin(r)) + Math.abs(bh * Math.cos(r));
  const cx = anchor.x * width;
  const cy = anchor.y * height;
  return { left: cx - w / 2, right: cx + w / 2, top: cy - h / 2, bottom: cy + h / 2 };
};

/**
 * Boxes that hold text at each keyframe. `glass` marks text inside an
 * opaque-ish glass card: the canvas is behind the DOM, so the rocket can
 * never draw over it, and the card keeps its text readable even while it
 * slides across the rocket during a scroll between stops.
 *
 * Boxes from the desktop layout in
 * journey.css (≥ 1024px). Kept beside the CSS numbers they mirror.
 */
const RAIL = 72;
export const contentBoxes = (key, { width: vw, height: vh }) => {
  if (key === 'pad' || key === 'pad-hold') {
    return [
      { name: 'pad panel', left: 48, right: Math.min(760, 0.62 * vw), top: 0, bottom: vh },
      { name: 'commander', left: 0.84 * vw, right: 0.84 * vw + 130, top: 0.61 * vh, bottom: 0.61 * vh + 40 },
    ];
  }
  if (key === 'liftoff') {
    return [
      { name: 'telemetry', glass: true, left: 48, right: 288, top: 0.19 * vh, bottom: 0.19 * vh + 132 },
      { name: 'flight plan', left: 0.5 * vw, right: vw, top: 0, bottom: vh },
    ];
  }
  const boxes = [{ name: 'panel', left: 0.37 * vw, right: vw, top: 0, bottom: vh }];
  // Every stop but the last has a caption card bottom-left (Now passing, or
  // the black hole's "rendered live" note); ~200px tall at desktop sizes.
  if (key !== 'contact') {
    boxes.push({ name: 'caption', glass: true, left: 48, right: 48 + Math.min(380, 0.3 * vw), top: vh - RAIL - 32 - 200, bottom: vh - RAIL - 32 });
  }
  return boxes;
};

/**
 * Text on screen part-way between keyframe `a` (the earlier stop, below)
 * and `b` (above), at linear progress `lin` between them. Keyframes sit
 * where a stop fills the screen, so at lin the boundary between the two
 * sections is lin of the way down the screen: b's content has slid in from
 * the top and a's has slid down by the same amount. Boxes are clipped to
 * the screen; boxes fully off screen are dropped.
 */
export const transitionBoxes = (aKey, bKey, lin, vp) => {
  const vh = vp.height;
  const shift = (boxes, dy, clipTop, clipBottom) =>
    boxes
      .map((b) => ({ ...b, top: Math.max(clipTop, b.top + dy), bottom: Math.min(clipBottom, b.bottom + dy) }))
      .filter((b) => b.bottom > b.top);
  return [
    ...shift(contentBoxes(aKey, vp), lin * vh, lin * vh, vh).map((b) => ({ ...b, key: aKey })),
    ...shift(contentBoxes(bKey, vp), (lin - 1) * vh, 0, lin * vh).map((b) => ({ ...b, key: bKey })),
  ];
};

export const intersects = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
