/**
 * Flight to infinity: flying AK-01 (pure). The rocket stays near z = 0 and
 * moves across the x/y plane; the world flies at it along +z. The camera
 * sits behind and above, tilted down a little (pitch, degrees), so the
 * rocket shows its length and the sky ahead has room for the landmarks.
 */
export const CAMERA = { y: 2.3, z: 8.5, fov: 55, pitch: -9 };

const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const TAN = Math.tan((CAMERA.fov * DEG) / 2);
const PITCH = CAMERA.pitch * DEG;

/** Roughly half the visible width and height around the rocket (sizes the play area). */
export const halfView = (aspect) => {
  const h = Math.hypot(CAMERA.y, CAMERA.z) * TAN;
  return { w: h * aspect, h };
};

/**
 * Where the rocket may fly for a screen shape: bx/by are the half extents.
 * Portrait phones get a narrow area, so objects shrink (k) and hazards thin
 * out (density) to keep the same room to dodge.
 */
export const playArea = (aspect) => {
  const bx = Math.min(halfView(aspect).w * 0.82, 6);
  const by = 2.4;
  return {
    bx,
    by,
    k: clamp(bx / 3, 0.7, 1),
    density: clamp((bx * by) / (6 * 2.4), 0.45, 1),
  };
};

/** World units per second. */
export const MAX_SPEED = 9;
const FOLLOW = 7; // how hard the rocket chases a pointer target
const RESPONSE = 10; // how fast velocity reaches what is asked for

/**
 * One step of steering. input: { target: {x, y} } from a pointer, or
 * { ax, ay } (-1..1) from keys; {} lets the rocket coast to a stop.
 * Mutates and returns rocket { x, y, vx, vy }.
 */
export const steer = (rocket, input, dt, area) => {
  let dx = 0;
  let dy = 0;
  if (input.target) {
    dx = (input.target.x - rocket.x) * FOLLOW;
    dy = (input.target.y - rocket.y) * FOLLOW;
  } else if (input.ax || input.ay) {
    dx = (input.ax || 0) * MAX_SPEED;
    dy = (input.ay || 0) * MAX_SPEED;
  }
  const want = Math.hypot(dx, dy);
  if (want > MAX_SPEED) {
    dx = (dx / want) * MAX_SPEED;
    dy = (dy / want) * MAX_SPEED;
  }
  const a = 1 - Math.exp(-RESPONSE * dt);
  rocket.vx += (dx - rocket.vx) * a;
  rocket.vy += (dy - rocket.vy) * a;
  const speed = Math.hypot(rocket.vx, rocket.vy);
  if (speed > MAX_SPEED) {
    rocket.vx = (rocket.vx / speed) * MAX_SPEED;
    rocket.vy = (rocket.vy / speed) * MAX_SPEED;
  }
  rocket.x += rocket.vx * dt;
  rocket.y += rocket.vy * dt;
  if (Math.abs(rocket.x) >= area.bx) {
    rocket.x = Math.sign(rocket.x) * area.bx;
    rocket.vx = 0;
  }
  if (Math.abs(rocket.y) >= area.by) {
    rocket.y = Math.sign(rocket.y) * area.by;
    rocket.vy = 0;
  }
  return rocket;
};

/**
 * The rocket's size at k = 1: the rocket box (hull and flame, as on the
 * site) is `height` tall; the hull runs from `front` (nose, ahead) to
 * `back` (nozzle) along z. hitR is a forgiving hull radius: a little
 * narrower than the fins, so a graze does not count.
 */
export const ROCKET_BOX = { height: 2, front: -0.98, back: 0.32, hitR: 0.15 };

/** Whether object { x, y, z, r } touches the rocket at { x, y }; k scales the rocket. */
export const hits = (rocket, o, k) => {
  const front = ROCKET_BOX.front * k;
  const back = ROCKET_BOX.back * k;
  const z = clamp(o.z, front, back);
  const d = Math.hypot(o.x - rocket.x, o.y - rocket.y, o.z - z);
  return d < o.r * 0.85 + ROCKET_BOX.hitR * k;
};

/** How much the camera follows the rocket (a little, for parallax). */
export const CAMERA_FOLLOW = { x: 0.25, y: 0.2 };
export const cameraAt = (rocket) => ({ x: rocket.x * CAMERA_FOLLOW.x, y: CAMERA.y + rocket.y * CAMERA_FOLLOW.y, z: CAMERA.z });

/** A world point -> normalised device coordinates (-1..1, y up) for a camera at `cam`. */
export const projectToNdc = (p, cam, aspect) => {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const z = p.z - cam.z;
  const cy = y * Math.cos(PITCH) + z * Math.sin(PITCH);
  const cz = -y * Math.sin(PITCH) + z * Math.cos(PITCH);
  return { x: x / (-cz * TAN * aspect), y: cy / (-cz * TAN) };
};

/**
 * A mouse at normalised device coordinates -> where the rocket must go to
 * sit under it: the pointer's ray through the tilted camera, met with the
 * rocket's plane. The camera follows the rocket, so this settles on the
 * point that is under the pointer once the camera has followed it there.
 */
export const pointerTarget = (ndcX, ndcY, aspect) => {
  const dy0 = ndcY * TAN;
  const dx = ndcX * TAN * aspect;
  const dy = dy0 * Math.cos(PITCH) + Math.sin(PITCH);
  const dz = dy0 * Math.sin(PITCH) - Math.cos(PITCH);
  let t = { x: 0, y: 0 };
  for (let i = 0; i < 8; i += 1) {
    const cam = cameraAt(t);
    const s = -cam.z / dz;
    t = { x: cam.x + dx * s, y: cam.y + dy * s };
  }
  return t;
};

const DRAG_GAIN = 1.5;

/** A finger dragged by (dx, dy) CSS px since `start` (the rocket then) -> where the rocket goes. */
export const dragTarget = (start, dxPx, dyPx, viewportHeightPx) => {
  const perPx = ((2 * halfView(1).h) / viewportHeightPx) * DRAG_GAIN;
  return { x: start.x + dxPx * perPx, y: start.y - dyPx * perPx };
};
