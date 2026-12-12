import { hits, steer } from './flight';
import { planChapter } from './plan';
import { SCORE } from './score';

/**
 * Flight to infinity: the game state and its step (pure apart from
 * mutating the state it is given, which the frame loop owns).
 *
 * phase: 'playing' | 'paused' | 'lost' | 'won'. update() returns the
 * events of the step: { type: 'chapter', index } | { type: 'hit', object }
 * | { type: 'near', object } (a close pass) | { type: 'lost', object }
 * | { type: 'won' }.
 */

export const SPAWN_Z = -170;
export const DESPAWN_Z = 12;
export const SHIELDS = SCORE.shields;
export const INVULNERABLE_S = 2;
const NEAR_MISS = 1.1; // how close (beyond touching) a pass counts as a near miss
const MAX_DT = 0.05; // a long frame (tab switch, GC) must not teleport hazards through the rocket

const lerp = (a, b, t) => a + (b - a) * t;

const startChapter = (game, index) => {
  game.chapter = index;
  game.t = 0;
  game.plan = planChapter(game.chapters[index], game.seed * 31 + index * 7 + game.attempt, game.area);
  game.next = 0;
  game.backdrop = null;
};

/**
 * A new game. invulnerable (tests and demos) turns collisions off;
 * startChapter skips ahead (retry, dev).
 */
export const createGame = ({ chapters, area, seed = 1, invulnerable = false, startChapter: first = 0 }) => {
  const game = {
    chapters,
    area,
    seed,
    attempt: 0,
    godMode: invulnerable,
    phase: 'playing',
    chapter: first,
    t: 0,
    time: 0,
    shields: SHIELDS,
    dodged: 0,
    score: 0,
    invulnerable: 0,
    rocket: { x: 0, y: 0, vx: 0, vy: 0 },
    objects: [],
    lastHit: null,
    serial: 0,
  };
  startChapter(game, first);
  return game;
};

/** The chapter's speed right now (world units per second). */
export const speedOf = (game) => {
  const { rules } = game.chapters[game.chapter];
  return lerp(rules.speed[0], rules.speed[1], Math.min(1, game.t / rules.duration));
};

const spawn = (game, e) => {
  if (e.backdrop) {
    game.backdrop = e;
    return;
  }
  const speed = speedOf(game) * (e.speedFactor ?? 1);
  const z = e.spawnZ ?? SPAWN_Z; // nearer when it must arrive early in a chapter
  const travel = -z / speed; // seconds until it reaches the rocket plane
  const tx = e.aim ? game.rocket.x + e.offset.dx : e.ax;
  const ty = e.aim ? game.rocket.y + e.offset.dy : e.ay;
  game.serial += 1;
  game.objects.push({
    ...e,
    id: game.serial,
    tx,
    ty,
    x: tx - e.vx * travel,
    y: ty - e.vy * travel,
    z,
    born: game.time, // for fading in objects that spawn nearer than SPAWN_Z
    speedFactor: e.speedFactor ?? 1,
    spin: (game.serial * 0.618) % 1,
  });
};

export const update = (game, dtIn, input) => {
  if (game.phase !== 'playing') return [];
  const dt = Math.min(dtIn, MAX_DT);
  const events = [];
  const chapter = game.chapters[game.chapter];

  steer(game.rocket, input, dt, game.area);
  game.t += dt;
  game.time += dt;
  game.invulnerable = Math.max(0, game.invulnerable - dt);

  while (game.next < game.plan.length && game.plan[game.next].t <= game.t) {
    spawn(game, game.plan[game.next]);
    game.next += 1;
  }

  const speed = speedOf(game);
  game.score += speed * dt * SCORE.perUnit;
  for (const o of game.objects) {
    o.z += speed * o.speedFactor * dt;
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    if (!o.hazard || o.hit) continue;
    if (!game.godMode && game.invulnerable === 0 && hits(game.rocket, o, game.area.k)) {
      o.hit = true;
      game.shields -= 1;
      game.invulnerable = INVULNERABLE_S;
      game.lastHit = o;
      events.push({ type: 'hit', object: o });
      if (game.shields <= 0) {
        game.phase = 'lost';
        events.push({ type: 'lost', object: o });
        return events;
      }
    } else if (!o.passed && o.z > game.area.k * 1.2 + o.r) {
      o.passed = true;
      game.dodged += 1;
      game.score += SCORE.dodge;
      if (Math.hypot(o.x - game.rocket.x, o.y - game.rocket.y) < o.r + NEAR_MISS * game.area.k) events.push({ type: 'near', object: o });
    }
  }
  game.objects = game.objects.filter((o) => o.z <= DESPAWN_Z);

  if (game.t >= chapter.rules.duration) {
    if (game.chapter === game.chapters.length - 1) {
      game.phase = 'won';
      game.score += SCORE.finish + game.shields * SCORE.shield;
      events.push({ type: 'won' });
    } else {
      startChapter(game, game.chapter + 1);
      game.shields = Math.min(SHIELDS, game.shields + 1);
      events.push({ type: 'chapter', index: game.chapter });
    }
  }
  return events;
};

/** The score as shown and submitted: whole points. */
export const scoreOf = (game) => Math.floor(game.score);

/** After a loss: the same chapter again, with fresh hazards and full shields. */
export const retryChapter = (game) => {
  game.attempt += 1;
  game.objects = [];
  game.shields = SHIELDS;
  game.invulnerable = 0;
  game.lastHit = null;
  game.rocket = { x: 0, y: 0, vx: 0, vy: 0 };
  game.phase = 'playing';
  startChapter(game, game.chapter);
  return game;
};

/**
 * What the "Now passing" card shows: the nearest named object still on its
 * way in (or just past), else the chapter's backdrop (the quasar, the
 * black hole), else nothing.
 */
export const nowPassing = (game) => {
  let best = null;
  for (const o of game.objects) {
    if (!o.name || o.z > 4) continue;
    if (!best || o.z > best.z) best = o;
  }
  return best || game.backdrop || null;
};
