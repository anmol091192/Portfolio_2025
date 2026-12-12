import { describe, expect, it } from 'vitest';
import content from '../../data/flightGame.json';
import { playArea } from './flight';
import { chapters, TOTAL_SECONDS } from './route';
import { createGame, DESPAWN_Z, INVULNERABLE_S, nowPassing, retryChapter, scoreOf, SHIELDS, SPAWN_Z, update } from './game';
import { SCORE } from './score';

const CHAPTERS = chapters(content);
const area = playArea(16 / 9);
const DT = 1 / 30;

const run = (game, seconds, input = {}) => {
  const events = [];
  for (let t = 0; t < seconds && game.phase === 'playing'; t += DT) events.push(...update(game, DT, input));
  return events;
};

describe('createGame', () => {
  it('starts in chapter 1 with full shields, the rocket centred and nothing in flight', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 1 });
    expect(g).toMatchObject({ phase: 'playing', chapter: 0, t: 0, shields: SHIELDS, dodged: 0 });
    expect(g.rocket).toMatchObject({ x: 0, y: 0 });
    expect(g.objects).toEqual([]);
  });
});

describe('update', () => {
  it('spawns far ahead and flies objects at the rocket, removing them once past the camera', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 2, invulnerable: true });
    run(g, 2.2);
    expect(g.objects.length).toBeGreaterThan(0);
    g.objects.forEach((o) => expect(o.z).toBeGreaterThanOrEqual(SPAWN_Z));
    run(g, 8);
    g.objects.forEach((o) => expect(o.z).toBeLessThanOrEqual(DESPAWN_Z));
  });

  it('aims some hazards at where the rocket is', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 3, invulnerable: true });
    g.rocket.x = 3;
    g.rocket.y = -1;
    run(g, 6);
    const aimed = g.objects.filter((o) => o.aim);
    expect(aimed.length).toBeGreaterThan(0);
    aimed.forEach((o) => {
      expect(Math.abs(o.tx - 3)).toBeLessThan(1);
      expect(Math.abs(o.ty + 1)).toBeLessThan(1);
    });
  });

  it('a hit costs a shield, then gives a moment of safety', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 4 });
    g.objects.push({ id: 'x', kind: 'rock', hazard: true, x: 0, y: 0, z: -1, r: 0.4, vx: 0, vy: 0, speedFactor: 1 });
    g.objects.push({ id: 'y', kind: 'rock', hazard: true, x: 0, y: 0, z: -3, r: 0.4, vx: 0, vy: 0, speedFactor: 1 });
    const events = run(g, 0.1);
    expect(events.filter((e) => e.type === 'hit')).toHaveLength(1);
    expect(g.shields).toBe(SHIELDS - 1);
    expect(g.invulnerable).toBeGreaterThan(INVULNERABLE_S - 0.2);
  });

  it('counts the hazards flown past, each worth points', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 5 });
    g.objects.push({ id: 'x', kind: 'rock', hazard: true, x: 3, y: 0, z: -1, r: 0.4, vx: 0, vy: 0, speedFactor: 1 });
    run(g, 0.3);
    expect(g.dodged).toBe(1);
    expect(g.score).toBeGreaterThanOrEqual(SCORE.dodge);
  });

  it('reports a near miss (for the whoosh), but not a hazard that passes far away', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 5 });
    g.objects.push({ id: 'close', kind: 'rock', hazard: true, x: 1.1, y: 0, z: -1, r: 0.4, vx: 0, vy: 0, speedFactor: 1 });
    g.objects.push({ id: 'far', kind: 'rock', hazard: true, x: 5, y: 0, z: -1, r: 0.4, vx: 0, vy: 0, speedFactor: 1 });
    const near = run(g, 0.3).filter((e) => e.type === 'near');
    expect(near.map((e) => e.object.id)).toEqual(['close']);
  });

  it('scores the distance flown, more when flying faster', () => {
    const early = createGame({ chapters: CHAPTERS, area, seed: 14, invulnerable: true });
    run(early, 1);
    const late = createGame({ chapters: CHAPTERS, area, seed: 14, invulnerable: true, startChapter: 4 });
    run(late, 1);
    expect(scoreOf(early)).toBeGreaterThan(0);
    expect(late.score).toBeGreaterThan(early.score);
  });

  it('adds the finishing bonus for reaching TON 618, more for shields kept', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 15, invulnerable: true, startChapter: 4 });
    g.t = CHAPTERS[4].rules.duration - 0.01;
    const before = g.score;
    run(g, 0.1);
    expect(g.phase).toBe('won');
    expect(g.score - before).toBeGreaterThanOrEqual(SCORE.finish + SHIELDS * SCORE.shield);
  });

  it('is lost when the last shield goes, and remembers what hit the rocket', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 6 });
    g.shields = 1;
    g.objects.push({ id: 'b', kind: 'rock', hazard: true, name: '101955 Bennu', fact: 'f', x: 0, y: 0, z: -0.5, r: 0.4, vx: 0, vy: 0, speedFactor: 1 });
    const events = run(g, 0.2);
    expect(g.phase).toBe('lost');
    expect(g.lastHit.name).toBe('101955 Bennu');
    expect(events.at(-1)).toMatchObject({ type: 'lost' });
  });

  it('moves through every chapter in order and is won at TON 618 after about two and a half minutes', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 7, invulnerable: true });
    const events = run(g, TOTAL_SECONDS + 5);
    expect(events.filter((e) => e.type === 'chapter').map((e) => e.index)).toEqual([1, 2, 3, 4]);
    expect(g.phase).toBe('won');
    expect(g.time).toBeCloseTo(TOTAL_SECONDS, 0);
  });

  it('gives a shield back at the start of each chapter, up to the maximum', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 8, invulnerable: true });
    g.shields = 1;
    run(g, CHAPTERS[0].rules.duration + 0.1);
    expect(g.chapter).toBe(1);
    expect(g.shields).toBe(2);
  });

  it('does nothing unless playing', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 9 });
    g.phase = 'paused';
    expect(update(g, DT, { ax: 1 })).toEqual([]);
    expect(g.t).toBe(0);
    expect(g.rocket.x).toBe(0);
  });

  it('a rocket sitting still gets hit: aimed hazards make it a game', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 10 });
    run(g, 60);
    expect(g.shields).toBeLessThan(SHIELDS);
  });
});

describe('retryChapter', () => {
  it('restarts the lost chapter with full shields, keeping the time and score', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 11, startChapter: 2 });
    g.phase = 'lost';
    g.shields = 0;
    g.time = 80;
    g.dodged = 40;
    g.t = 9;
    retryChapter(g);
    expect(g).toMatchObject({ phase: 'playing', chapter: 2, t: 0, shields: SHIELDS, time: 80, dodged: 40, objects: [] });
  });
});

describe('nowPassing', () => {
  it('shows the nearest named object on its way in, and the chapter backdrop otherwise', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 12, startChapter: 4 });
    run(g, 0.7);
    g.objects = [];
    expect(nowPassing(g)?.name).toBe('Whirlpool (M51)');
    g.objects.push({ id: 'n', name: 'Near', fact: 'x', hazard: true, x: 0, y: 0, z: -40, r: 0.3 });
    g.objects.push({ id: 'f', name: 'Far', fact: 'y', hazard: true, x: 0, y: 0, z: -150, r: 0.3 });
    expect(nowPassing(g).name).toBe('Near');
  });

  it('shows nothing before the first named object of a chapter without a backdrop', () => {
    const g = createGame({ chapters: CHAPTERS, area, seed: 13 });
    expect(nowPassing(g)).toBeNull();
  });
});
