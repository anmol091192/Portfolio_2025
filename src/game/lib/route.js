/**
 * Flight to infinity: the route (pure). Five chapters: the asteroid belt,
 * the outer planets, Andromeda, deep space and TON 618. The names, objects
 * and facts live in src/data/flightGame.json; how each chapter plays lives
 * here.
 *
 * - duration: seconds; speed: world units/s at the start and end of the
 *   chapter (the world flies at the rocket, which stays at z = 0).
 * - rate: hazards per second at the start and end (scaled to the screen).
 * - aim: share of hazards aimed at where the rocket is (gentle at first).
 * - kind: the chapter's filler hazard; size: its radius range.
 * - swirl: hazards curl in toward the black hole.
 */
export const CHAPTER_RULES = {
  asteroids: { duration: 34, speed: [30, 40], rate: [0.8, 1.6], aim: 0.2, kind: 'rock', size: [0.22, 0.7] },
  planets: { duration: 40, speed: [38, 48], rate: [0.9, 1.7], aim: 0.25, kind: 'icy', size: [0.2, 0.6] },
  andromeda: { duration: 34, speed: [46, 56], rate: [1.0, 1.8], aim: 0.3, kind: 'star', size: [0.2, 0.42] },
  galaxies: { duration: 34, speed: [52, 62], rate: [1.1, 1.9], aim: 0.3, kind: 'star', size: [0.2, 0.42] },
  ton618: { duration: 28, speed: [58, 74], rate: [1.2, 2.1], aim: 0.3, kind: 'clump', size: [0.2, 0.55], swirl: true },
};

export const TOTAL_SECONDS = Object.values(CHAPTER_RULES).reduce((s, r) => s + r.duration, 0);

/** The content's chapters, each with its rules. Throws on a chapter without rules. */
export const chapters = (content) =>
  content.chapters.map((c) => {
    const rules = CHAPTER_RULES[c.id];
    if (!rules) throw new Error(`no rules for chapter "${c.id}"`);
    return { ...c, rules };
  });

export const AU_KM = 1.496e8;
export const LY_KM = 9.461e12;

// Distance from the Sun at each chapter boundary: 1 AU, the outer edge of
// the asteroid belt, Neptune, Andromeda, the Sombrero galaxy and TON 618
// (its light-travel distance).
const MARKS_KM = [1, 3.2, 30].map((au) => au * AU_KM).concat([2.5e6, 30e6, 10.8e9].map((ly) => ly * LY_KM));

/** Distance shown at a chapter and the progress through it (0..1), log-interpolated. */
export const distanceKm = (chapter, progress) => {
  const i = Math.min(Math.max(chapter, 0), MARKS_KM.length - 2);
  const p = Math.min(1, Math.max(0, progress));
  const a = Math.log(MARKS_KM[i]);
  const b = Math.log(MARKS_KM[i + 1]);
  return Math.exp(a + (b - a) * p);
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
