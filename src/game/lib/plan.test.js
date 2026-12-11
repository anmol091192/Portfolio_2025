import { describe, expect, it } from 'vitest';
import content from '../../data/flightGame.json';
import { playArea } from './flight';
import { chapters } from './route';
import { MAX_COVER, planChapter, radiusFor } from './plan';

const CHAPTERS = chapters(content);
const byId = (id) => CHAPTERS.find((c) => c.id === id);
const desktop = playArea(16 / 9);
const phone = playArea(390 / 844);

describe('radiusFor', () => {
  it('makes bigger bodies bigger, but keeps every one dodgeable', () => {
    expect(radiusFor(0.49)).toBeLessThan(radiusFor(33));
    expect(radiusFor(33)).toBeLessThan(radiusFor(940));
    expect(radiusFor(940)).toBeLessThan(radiusFor(2377));
    expect(radiusFor(2377)).toBeLessThanOrEqual(1.25);
    expect(radiusFor(1e9)).toBe(1.25);
  });
});

describe('planChapter', () => {
  it('is the same for the same seed and different for another', () => {
    const a = planChapter(byId('asteroids'), 7, desktop);
    expect(planChapter(byId('asteroids'), 7, desktop)).toEqual(a);
    expect(planChapter(byId('asteroids'), 8, desktop)).not.toEqual(a);
  });

  it('is sorted by time and leaves a quiet start for the chapter title', () => {
    CHAPTERS.forEach((c) => {
      const plan = planChapter(c, 3, desktop);
      const hazards = plan.filter((e) => e.hazard);
      expect(hazards.length).toBeGreaterThan(0);
      expect(hazards[0].t).toBeGreaterThanOrEqual(1.5);
      plan.forEach((e, i) => i && expect(e.t).toBeGreaterThanOrEqual(plan[i - 1].t));
      expect(plan.at(-1).t).toBeLessThan(c.rules.duration);
    });
  });

  it('brings every named object of a chapter exactly once, aimed at the player, with its fact', () => {
    CHAPTERS.forEach((c) => {
      const plan = planChapter(c, 5, desktop);
      [...c.objects, ...(c.scenery || [])].forEach((o) => {
        const found = plan.filter((e) => e.name === o.name);
        expect(found, `${c.id}: ${o.name}`).toHaveLength(1);
        expect(found[0].fact).toBe(o.fact);
      });
      plan.filter((e) => e.hazard && e.name).forEach((e) => expect(e.aim).toBe(true));
    });
  });

  it('gets busier toward the end of a chapter', () => {
    const plan = planChapter(byId('asteroids'), 2, desktop).filter((e) => e.hazard && !e.name);
    const d = byId('asteroids').rules.duration;
    const first = plan.filter((e) => e.t < d / 2).length;
    const second = plan.filter((e) => e.t >= d / 2).length;
    expect(second).toBeGreaterThan(first);
  });

  it('thins out hazards on a phone', () => {
    const count = (area) => planChapter(byId('planets'), 4, area).filter((e) => e.hazard).length;
    expect(count(phone)).toBeLessThan(count(desktop) * 0.7);
  });

  it('never fills more than MAX_COVER of the play area within half a second (seeds 1-30)', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      CHAPTERS.forEach((c) => {
        [desktop, phone].forEach((area) => {
          const hazards = planChapter(c, seed, area).filter((e) => e.hazard);
          const total = 4 * area.bx * area.by;
          hazards.forEach((e) => {
            const cover = hazards.filter((h) => h.t >= e.t && h.t < e.t + 0.5).reduce((s, h) => s + Math.PI * h.r * h.r, 0);
            expect(cover / total).toBeLessThanOrEqual(MAX_COVER);
          });
        });
      });
    }
  });

  it('passes the planets and small galaxies beside the flight path, never in it, on alternate sides', () => {
    [byId('planets'), byId('andromeda')].forEach((c) => {
      [desktop, phone].forEach((area) => {
        const beside = planChapter(c, 1, area).filter((e) => e.kind === 'planet' || (e.kind === 'galaxy' && !e.backdrop));
        expect(beside.length).toBeGreaterThan(1);
        beside.forEach((g, i) => {
          expect(g.hazard).toBe(false);
          expect(Math.abs(g.ax) - g.r).toBeGreaterThan(area.bx);
          if (i) expect(Math.sign(g.ax)).not.toBe(Math.sign(beside[i - 1].ax));
        });
      });
    });
  });

  it('fills the sky ahead with the big landmarks: Andromeda, the Whirlpool, the Sombrero, TON 618', () => {
    const backdrops = CHAPTERS.flatMap((c) => planChapter(c, 2, desktop).filter((e) => e.backdrop).map((e) => e.name));
    expect(backdrops).toEqual(['Andromeda (M31)', 'Whirlpool (M51)', 'Sombrero (M104)', 'TON 618']);
  });

  it('carries a moon’s own colour', () => {
    const io = planChapter(byId('planets'), 3, desktop).find((e) => e.name === 'Io');
    expect(io).toMatchObject({ kind: 'moon', color: '#d8c060', hazard: true });
  });
});
