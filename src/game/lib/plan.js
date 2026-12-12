import { mulberry32 } from '../../three/lib/stars';

/**
 * Flight to infinity: what comes at the rocket in a chapter, and when
 * (pure, seeded). Each event is spawned ahead at time t and flies at the
 * rocket plane:
 *
 * - Real objects (chapter.items) reach the rocket at their anchor time
 *   (`arrive`), when the distance shown is their real distance. They spawn
 *   at SPAWN_Z early enough to make it; when there isn't time (the start of
 *   a chapter) they spawn nearer, at `spawnZ`.
 * - hazard: collides; scenery (planets, galaxies, Voyager 1, markers) does
 *   not. A backdrop (Andromeda, the Whirlpool, TON 618) is not an object at
 *   all: it fills the sky ahead from the previous backdrop's arrival until
 *   its own. A marker (the heliopause) is only a "Now passing" card.
 * - Arrival: an aimed event arrives at where the rocket is when it spawns,
 *   plus `offset`, so nobody can sit still in a corner; others arrive at
 *   (ax, ay).
 * - vx/vy: sideways drift (comets cross the path, gas swirls in).
 */

export const MAX_COVER = 0.35; // most of the play area hazards may fill in half a second
const QUIET_START = 1.6; // seconds for the chapter title before the first hazard
const QUIET_END = 1.2;
const SPAWN_DEPTH = 170; // matches SPAWN_Z in game.js
const EARLIEST_SCENERY = 0.3;
const CLUSTER_SIZE = 4;

const lerp = (a, b, t) => a + (b - a) * t;

/** A body's radius in world units from its size in km: bigger is bigger, never undodgeable. */
export const radiusFor = (km) => {
  const r = 0.3 + 0.12 * Math.log10(1 + km) + (km > 100 ? 0.35 * Math.log10(km / 100) : 0);
  return Math.min(1.25, r);
};

const KIND_FOR_NAMED = { rock: 'rock', comet: 'comet', icy: 'icy', moon: 'moon', star: 'star' };
const SCENERY = new Set(['planet', 'galaxy', 'cluster', 'voyager', 'marker', 'blackhole']);
const PLANET_RADIUS = { jupiter: [11, 13], saturn: [11, 13], uranus: [7, 8.5], neptune: [7, 8.5], mars: [4, 5], pluto: [1.8, 2.2] };

const coverOf = (events, t) =>
  events.filter((e) => e.hazard && e.t >= t - 0.5 && e.t < t + 0.5).reduce((s, e) => s + Math.PI * e.r * e.r, 0);

export const planChapter = (chapter, seed, area) => {
  const rng = mulberry32(seed);
  const between = (a, b) => lerp(a, b, rng());
  const { rules } = chapter;
  const { duration } = rules;
  const end = duration - QUIET_END;
  const total = 4 * area.bx * area.by;
  const events = [];

  const speedAt = (t) => lerp(rules.speed[0], rules.speed[1], Math.min(1, t / duration));
  // When to spawn so as to reach the rocket at `arrive`; nearer if there isn't time.
  const timed = (arrive, factor, earliest) => {
    // Fly backwards from the rocket (the speed rises during the flight)
    // until SPAWN_DEPTH is covered, or the earliest spawn time is reached.
    const step = 0.005;
    let z = 0;
    let t = arrive;
    while (z > -SPAWN_DEPTH && t - step >= earliest) {
      t -= step;
      z -= speedAt(t) * factor * step;
    }
    return z <= -SPAWN_DEPTH ? { t } : { t, spawnZ: z };
  };

  let side = -1;
  let lastBackdrop = EARLIEST_SCENERY;
  (chapter.items || []).forEach((o, i) => {
    const arrive = chapter.anchors[i].t;
    const base = { arrive, name: o.name, fact: o.fact, vx: 0, vy: 0 };

    if (o.backdrop) {
      events.push({ ...base, t: lastBackdrop, kind: o.kind, look: o.look, hazard: false, r: 0, ax: 0, ay: 0, backdrop: true });
      lastBackdrop = arrive;
      return;
    }

    if (!SCENERY.has(o.kind)) {
      // A real hazard: always aimed.
      const kind = KIND_FOR_NAMED[o.kind] || rules.kind;
      const crossing = kind === 'comet' ? (rng() < 0.5 ? -1 : 1) * between(2.5, 4) : 0;
      const when = timed(arrive, 1, QUIET_START);
      events.push({
        ...base,
        ...when,
        kind,
        hazard: true,
        r: (kind === 'star' ? 0.45 : radiusFor(o.km)) * area.k,
        stretch: o.stretch || 1,
        color: o.color,
        aim: true,
        offset: { dx: between(-0.4, 0.4), dy: between(-0.4, 0.4) },
        vx: crossing,
        vy: crossing ? between(-1, 1) : 0,
      });
      return;
    }

    const scenery = { ...base, kind: o.kind, look: o.look, hazard: false };
    if (o.kind === 'marker') {
      events.push({ ...scenery, ...timed(arrive, 1, EARLIEST_SCENERY), r: 0, ax: 0, ay: 0 });
      return;
    }
    side = -side;
    if (o.kind === 'planet') {
      const [lo, hi] = PLANET_RADIUS[o.look] || [6, 8];
      const r = between(lo, hi);
      const speedFactor = 0.3;
      events.push({ ...scenery, ...timed(arrive, speedFactor, EARLIEST_SCENERY), r, ax: side * (area.bx + 4 + r), ay: between(1, 4), speedFactor });
    } else if (o.kind === 'galaxy') {
      const r = between(4, 6);
      const speedFactor = 0.3;
      events.push({ ...scenery, ...timed(arrive, speedFactor, EARLIEST_SCENERY), r, ax: side * (area.bx + 3 + r * 0.5), ay: between(0, 3), speedFactor });
    } else if (o.kind === 'cluster') {
      // Several galaxies together, beside the path; only the first carries the name.
      const speedFactor = 0.3;
      for (let k = 0; k < CLUSTER_SIZE; k += 1) {
        const r = between(1.6, 2.8);
        const at = arrive + k * 0.35;
        events.push({
          ...(k === 0 ? scenery : { arrive: at, kind: 'galaxy', hazard: false, vx: 0, vy: 0 }),
          ...timed(at, speedFactor, EARLIEST_SCENERY),
          kind: 'galaxy',
          look: 'elliptical',
          cluster: true,
          r,
          ax: side * (area.bx + 3 + r + between(0, 6)),
          ay: between(-1, 5),
          speedFactor,
        });
      }
    } else {
      const speedFactor = 0.55;
      events.push({ ...scenery, ...timed(arrive, speedFactor, EARLIEST_SCENERY), r: 0.5 * area.k, ax: side * Math.min(area.bx * 0.8, 2.4), ay: 1.4, speedFactor });
    }
  });

  // Filler: the chapter's anonymous hazards, busier as the chapter goes on.
  for (let t = QUIET_START + between(0, 0.4); t < end; ) {
    const rate = lerp(rules.rate[0], rules.rate[1], t / duration) * area.density;
    const r = between(rules.size[0], rules.size[1]) * area.k;
    const aim = rng() < rules.aim;
    const swirling = rules.swirlFrom !== undefined && t >= rules.swirlFrom * duration;
    const swirl = swirling ? between(1.5, 3) * (rng() < 0.5 ? -1 : 1) : 0;
    const e = {
      t,
      kind: rules.kind,
      hazard: true,
      r,
      aim,
      offset: { dx: between(-0.6, 0.6), dy: between(-0.6, 0.6) },
      ax: between(-area.bx, area.bx) * 1.1,
      ay: between(-area.by, area.by) * 1.1,
      vx: swirl,
      vy: swirl ? between(-1.5, 1.5) : 0,
    };
    if ((coverOf(events, t) + Math.PI * r * r) / total <= MAX_COVER / 2) events.push(e);
    t += (1 / rate) * between(0.7, 1.3);
  }

  return events.sort((a, b) => a.t - b.t);
};
