import { mulberry32 } from '../../three/lib/stars';

/**
 * Flight to infinity: what comes at the rocket in a chapter, and when
 * (pure, seeded). Each event is spawned far ahead at time t and flies at
 * the rocket plane:
 *
 * - hazard: collides; scenery (planets, galaxies, Voyager 1, the black
 *   hole) does not. A backdrop (Andromeda, the Whirlpool, the Sombrero,
 *   TON 618) is not an object at all: it fills the sky ahead until the
 *   next one.
 * - Arrival: an aimed event arrives at where the rocket is when it spawns,
 *   plus `offset`, so nobody can sit still in a corner; others arrive at
 *   (ax, ay).
 * - vx/vy: sideways drift (comets cross the path).
 * - name/fact: a real object, shown in the "Now passing" card.
 */

export const MAX_COVER = 0.35; // most of the play area hazards may fill in half a second
const QUIET_START = 1.6; // seconds for the chapter title before the first hazard
const QUIET_END = 1.2;

const lerp = (a, b, t) => a + (b - a) * t;

/** A body's radius in world units from its size in km: bigger is bigger, never undodgeable. */
export const radiusFor = (km) => {
  const r = 0.3 + 0.12 * Math.log10(1 + km) + (km > 100 ? 0.35 * Math.log10(km / 100) : 0);
  return Math.min(1.25, r);
};

const KIND_FOR_NAMED = { comet: 'comet', icy: 'icy', moon: 'moon', star: 'star' };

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

  // Named real objects first, spread evenly through the chapter, always aimed.
  const named = chapter.objects || [];
  named.forEach((o, i) => {
    const kind = KIND_FOR_NAMED[o.kind] || rules.kind;
    const crossing = kind === 'comet' ? (rng() < 0.5 ? -1 : 1) * between(2.5, 4) : 0;
    events.push({
      t: lerp(QUIET_START + 1, end - 1.5, (i + 0.5) / named.length),
      kind,
      hazard: true,
      name: o.name,
      fact: o.fact,
      r: (kind === 'star' ? 0.45 : radiusFor(o.km)) * area.k,
      stretch: o.stretch || 1,
      color: o.color,
      aim: true,
      offset: { dx: between(-0.4, 0.4), dy: between(-0.4, 0.4) },
      vx: crossing,
      vy: crossing ? between(-1, 1) : 0,
    });
  });

  // Scenery: the chapter's landmarks. Planets and small galaxies pass
  // beside the path, alternating sides; backdrops fill the sky ahead.
  let side = -1;
  (chapter.scenery || []).forEach((sc) => {
    const base = { t: Math.max(0.2, sc.at * duration), kind: sc.kind, hazard: false, name: sc.name, fact: sc.fact, look: sc.look, vx: 0, vy: 0 };
    if (sc.backdrop) {
      events.push({ ...base, r: 0, ax: 0, ay: 0, backdrop: true });
      return;
    }
    side = -side;
    if (sc.kind === 'planet') {
      const r = sc.look === 'jupiter' || sc.look === 'saturn' ? between(11, 13) : between(7, 8.5);
      events.push({ ...base, r, ax: side * (area.bx + 4 + r), ay: between(1, 4), speedFactor: 0.22 });
    } else if (sc.kind === 'galaxy') {
      const r = between(4, 6);
      events.push({ ...base, r, ax: side * (area.bx + 3 + r * 0.5), ay: between(0, 3), speedFactor: 0.3 });
    } else {
      events.push({ ...base, r: 0.5 * area.k, ax: side * Math.min(area.bx * 0.8, 2.4), ay: 1.4, speedFactor: 0.55 });
    }
  });

  // Filler: the chapter's anonymous hazards, busier as the chapter goes on.
  for (let t = QUIET_START + between(0, 0.4); t < end; ) {
    const rate = lerp(rules.rate[0], rules.rate[1], t / duration) * area.density;
    const r = between(rules.size[0], rules.size[1]) * area.k;
    const aim = rng() < rules.aim;
    const swirl = rules.swirl ? between(1.5, 3) * (rng() < 0.5 ? -1 : 1) : 0;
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
