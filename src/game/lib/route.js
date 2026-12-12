/**
 * Flight to infinity: the route (pure). Five chapters, in order of real
 * distance from the Sun: the inner Solar System, the giant planets (the
 * route Voyager 2 flew), the edge of the Solar System, out of the Milky Way
 * to Andromeda (a detour: Andromeda lies roughly behind us as seen from
 * TON 618), then a straight course for TON 618. The names, distances and
 * facts live in src/data/flightGame.json; how each chapter plays lives here.
 *
 * - duration: seconds; speed: world units/s at the start and end of the
 *   chapter (the world flies at the rocket, which stays at z = 0).
 * - rate: hazards per second at the start and end (scaled to the screen).
 * - aim: share of hazards aimed at where the rocket is (gentle at first).
 * - kind: the chapter's filler hazard; size: its radius range.
 * - swirlFrom: from this share of the chapter on, hazards curl in toward
 *   the black hole.
 */
export const CHAPTER_RULES = {
  inner: { duration: 34, speed: [30, 40], rate: [0.8, 1.6], aim: 0.2, kind: 'rock', size: [0.22, 0.7] },
  giants: { duration: 40, speed: [38, 48], rate: [0.8, 1.5], aim: 0.25, kind: 'icy', size: [0.2, 0.6] },
  edge: { duration: 30, speed: [44, 54], rate: [0.9, 1.7], aim: 0.28, kind: 'icy', size: [0.2, 0.55] },
  local: { duration: 38, speed: [50, 60], rate: [1.0, 1.8], aim: 0.3, kind: 'star', size: [0.2, 0.42] },
  deep: { duration: 38, speed: [56, 72], rate: [1.1, 2.0], aim: 0.3, kind: 'clump', size: [0.2, 0.55], swirlFrom: 0.75 },
};

export const TOTAL_SECONDS = Object.values(CHAPTER_RULES).reduce((s, r) => s + r.duration, 0);

export const AU_KM = 1.496e8;
export const LY_KM = 9.461e12;

/** { au } or { ly } (as written in the content) in km. */
export const toKm = (d) => {
  if (typeof d?.au === 'number') return d.au * AU_KM;
  if (typeof d?.ly === 'number') return d.ly * LY_KM;
  throw new Error(`unknown distance ${JSON.stringify(d)}`);
};

const FIRST_ARRIVAL_S = 5; // after the chapter title
const LAST_ARRIVAL_S = 2.5; // before the chapter's end

/**
 * When the rocket reaches each object (seconds into the chapter): evenly
 * spaced in path order, so each "Now passing" card gets its time. A black
 * hole at the end of the list is reached at the very end of the chapter.
 */
const arrivals = (items, duration) => {
  const last = items.at(-1)?.kind === 'blackhole';
  const n = items.length - (last ? 1 : 0);
  const a = FIRST_ARRIVAL_S;
  const b = duration - LAST_ARRIVAL_S;
  const times = Array.from({ length: n }, (_, i) => (n === 1 ? (a + b) / 2 : a + ((b - a) * i) / (n - 1)));
  if (last) times.push(duration);
  return times;
};

/**
 * The content's chapters, each with its rules, its range in km, and the
 * anchors of its distance: object i is reached at anchors[i].t, when the
 * distance shown is exactly its real distance. Throws on a chapter
 * without rules.
 */
export const chapters = (content) =>
  content.chapters.map((c) => {
    const rules = CHAPTER_RULES[c.id];
    if (!rules) throw new Error(`no rules for chapter "${c.id}"`);
    const items = c.items || [];
    const times = arrivals(items, rules.duration);
    return {
      ...c,
      items,
      rules,
      fromKm: toKm(c.from),
      toKm: toKm(c.to),
      anchors: items.map((o, i) => ({ t: times[i], km: toKm(o.dist) })),
    };
  });

/**
 * The distance from the Sun `t` seconds into a chapter: log-interpolated
 * between the chapter's start, each object as it is reached, and the
 * chapter's end. So it reads right at every object, and the rocket seems
 * to slow down where the path is crowded (Jupiter's moons, Andromeda's
 * satellites) and race through the empty stretches.
 */
export const distanceAt = (chapter, t) => {
  const { duration } = chapter.rules;
  const points = [{ t: 0, km: chapter.fromKm }, ...chapter.anchors, { t: duration, km: chapter.toKm }];
  const x = Math.min(duration, Math.max(0, t));
  for (let i = 1; i < points.length; i += 1) {
    const p = points[i - 1];
    const q = points[i];
    if (x <= q.t) {
      if (q.t <= p.t) return q.km;
      const f = (x - p.t) / (q.t - p.t);
      return Math.exp(Math.log(p.km) + (Math.log(q.km) - Math.log(p.km)) * f);
    }
  }
  return chapter.toKm;
};

const number = (v, digits = 0) => v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const formatDistance = (km) => {
  const au = km / AU_KM;
  if (km < 0.5 * LY_KM) return `${number(au, au < 10 ? 1 : 0)} AU`;
  const ly = km / LY_KM;
  if (ly < 1000) return `${number(ly, 1)} ly`;
  if (ly < 1e6) return `${number(Math.round(ly / 1000) * 1000)} ly`;
  if (ly < 1e9) return `${number(ly / 1e6, 1)} million ly`;
  return `${number(ly / 1e9, 1)} billion ly`;
};

export const formatTime = (seconds) => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Fills {name} placeholders; unknown ones stay as they are. */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));
