import { describe, expect, it } from 'vitest';
import content from '../../data/flightGame.json';
import { AU_KM, CHAPTER_RULES, chapters, distanceKm, fill, formatDistance, formatTime, LY_KM, TOTAL_SECONDS } from './route';

describe('route', () => {
  it('has rules for every chapter in the content, in order, ending at TON 618', () => {
    const list = chapters(content);
    expect(list.map((c) => c.id)).toEqual(['asteroids', 'planets', 'andromeda', 'galaxies', 'ton618']);
    list.forEach((c) => {
      expect(c.rules).toBe(CHAPTER_RULES[c.id]);
      expect(c.name).toBeTruthy();
    });
  });

  it('throws when the content names a chapter the game has no rules for', () => {
    expect(() => chapters({ chapters: [{ id: 'nebula', objects: [] }] })).toThrow(/no rules for chapter "nebula"/);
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

  it('distance climbs from 1 AU to TON 618 and never goes back', () => {
    expect(distanceKm(0, 0)).toBeCloseTo(AU_KM, -3);
    let last = 0;
    for (let i = 0; i < 5; i += 1) {
      for (let p = 0; p <= 1; p += 0.25) {
        const d = distanceKm(i, p);
        expect(d).toBeGreaterThanOrEqual(last);
        last = d;
      }
    }
    expect(distanceKm(4, 1) / LY_KM).toBeCloseTo(10.8e9, -8);
    expect(distanceKm(3, 0) / LY_KM).toBeCloseTo(2.5e6, -4);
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
