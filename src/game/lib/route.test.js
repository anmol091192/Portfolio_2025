import { describe, expect, it } from 'vitest';
import content from '../../data/flightGame.json';
import { AU_KM, CHAPTER_RULES, chapters, distanceAt, fill, formatDistance, formatTime, LY_KM, toKm, TOTAL_SECONDS } from './route';

const CHAPTERS = chapters(content);
const SCENERY = new Set(['planet', 'galaxy', 'cluster', 'voyager', 'marker', 'blackhole']);
const HAZARD = new Set([undefined, 'rock', 'comet', 'moon', 'star']);

describe('route', () => {
  it('has rules for every chapter in the content, in order, ending at TON 618', () => {
    expect(CHAPTERS.map((c) => c.id)).toEqual(['inner', 'giants', 'edge', 'local', 'deep']);
    CHAPTERS.forEach((c) => {
      expect(c.rules).toBe(CHAPTER_RULES[c.id]);
      expect(c.name).toBeTruthy();
    });
    expect(CHAPTERS.at(-1).items.at(-1)).toMatchObject({ name: 'TON 618', kind: 'blackhole' });
  });

  it('throws when the content names a chapter the game has no rules for', () => {
    expect(() => chapters({ chapters: [{ id: 'nebula', items: [], from: { au: 1 }, to: { au: 2 } }] })).toThrow(/no rules for chapter "nebula"/);
  });

  it('lasts about three minutes', () => {
    expect(TOTAL_SECONDS).toBeGreaterThan(160);
    expect(TOTAL_SECONDS).toBeLessThan(200);
  });

  it('aims fewer hazards at the rocket early on', () => {
    const aims = Object.values(CHAPTER_RULES).map((r) => r.aim);
    aims.forEach((a, i) => i && expect(a).toBeGreaterThanOrEqual(aims[i - 1]));
    expect(aims[0]).toBeLessThan(aims.at(-1));
  });

  it('speeds up within every chapter and never slows from one chapter to the next', () => {
    const rules = Object.values(CHAPTER_RULES);
    rules.forEach((r) => expect(r.speed[1]).toBeGreaterThan(r.speed[0]));
    for (let i = 1; i < rules.length; i += 1) expect(rules[i].speed[0]).toBeGreaterThanOrEqual(rules[i - 1].speed[0]);
  });
});

describe('the path is in order of real distance', () => {
  it('converts AU and light-years to km', () => {
    expect(toKm({ au: 1 })).toBe(AU_KM);
    expect(toKm({ ly: 2 })).toBe(2 * LY_KM);
    expect(() => toKm({ pc: 1 })).toThrow();
  });

  it('runs from Earth (1 AU) to TON 618 (10.8 billion ly), each chapter starting where the last ended', () => {
    expect(CHAPTERS[0].fromKm).toBe(AU_KM);
    expect(CHAPTERS.at(-1).toKm / LY_KM).toBeCloseTo(10.8e9, -6);
    CHAPTERS.forEach((c, i) => {
      expect(c.toKm).toBeGreaterThan(c.fromKm);
      if (i) expect(c.fromKm).toBe(CHAPTERS[i - 1].toKm);
    });
  });

  it('lists every chapter’s objects nearest first, all inside the chapter’s range', () => {
    CHAPTERS.forEach((c) => {
      c.items.forEach((o, i) => {
        const km = toKm(o.dist);
        expect(km, `${c.id}: ${o.name}`).toBeGreaterThanOrEqual(c.fromKm);
        expect(km, `${c.id}: ${o.name}`).toBeLessThanOrEqual(c.toKm);
        if (i) expect(km, `${c.id}: ${o.name} after ${c.items[i - 1].name}`).toBeGreaterThanOrEqual(toKm(c.items[i - 1].dist));
      });
    });
  });

  it('gives every object a known kind and a fact; hazards a size', () => {
    CHAPTERS.forEach((c) =>
      c.items.forEach((o) => {
        expect(SCENERY.has(o.kind) || HAZARD.has(o.kind), `${o.name}: ${o.kind}`).toBe(true);
        expect(o.fact.length, o.name).toBeGreaterThan(20);
        if (HAZARD.has(o.kind) && o.kind !== 'star') expect(o.km, o.name).toBeGreaterThan(0);
      })
    );
  });

  it('times each object’s arrival in path order, inside the chapter, TON 618 at the very end', () => {
    CHAPTERS.forEach((c) => {
      expect(c.anchors).toHaveLength(c.items.length);
      c.anchors.forEach((a, i) => {
        expect(a.t).toBeGreaterThan(0);
        expect(a.t).toBeLessThanOrEqual(c.rules.duration);
        if (i) expect(a.t - c.anchors[i - 1].t).toBeGreaterThanOrEqual(2);
      });
    });
    const deep = CHAPTERS.at(-1);
    expect(deep.anchors.at(-1).t).toBe(deep.rules.duration);
  });

  it('shows each object’s real distance at the moment the rocket reaches it', () => {
    CHAPTERS.forEach((c) =>
      c.items.forEach((o, i) => {
        const shown = distanceAt(c, c.anchors[i].t);
        expect(shown / toKm(o.dist), o.name).toBeCloseTo(1, 6);
      })
    );
  });

  it('never goes back: distance climbs smoothly from the start to the end of every chapter', () => {
    let last = 0;
    CHAPTERS.forEach((c) => {
      expect(distanceAt(c, 0) / c.fromKm).toBeCloseTo(1, 6);
      expect(distanceAt(c, c.rules.duration) / c.toKm).toBeCloseTo(1, 6);
      for (let t = 0; t <= c.rules.duration; t += 0.5) {
        const d = distanceAt(c, t);
        expect(d).toBeGreaterThanOrEqual(last * (1 - 1e-12));
        last = d;
      }
    });
  });

  it('formats distances in AU, then light-years', () => {
    expect(formatDistance(AU_KM)).toBe('1.0 AU');
    expect(formatDistance(42.4 * AU_KM)).toBe('42 AU');
    expect(formatDistance(4.24 * LY_KM)).toBe('4.2 ly');
    expect(formatDistance(160000 * LY_KM)).toBe('160,000 ly');
    expect(formatDistance(2.5e6 * LY_KM)).toBe('2.5 million ly');
    expect(formatDistance(10.8e9 * LY_KM)).toBe('10.8 billion ly');
  });

  it('formats elapsed time as m:ss', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65.9)).toBe('1:05');
    expect(formatTime(600)).toBe('10:00');
  });

  it('fills {placeholders} in copy', () => {
    expect(fill('Chapter {chapter} of {total}', { chapter: 2, total: 7 })).toBe('Chapter 2 of 7');
    expect(fill('Hit by {name}', {})).toBe('Hit by {name}');
  });
});
