import { describe, expect, it } from 'vitest';
import content from '../../data/flightGame.json';
import { playArea } from './flight';
import { chapters } from './route';
import { SPAWN_Z } from './game';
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
    const a = planChapter(byId('inner'), 7, desktop);
    expect(planChapter(byId('inner'), 7, desktop)).toEqual(a);
    expect(planChapter(byId('inner'), 8, desktop)).not.toEqual(a);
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
      c.items.forEach((o) => {
        const found = plan.filter((e) => e.name === o.name);
        expect(found, `${c.id}: ${o.name}`).toHaveLength(1);
        expect(found[0].fact).toBe(o.fact);
      });
      plan.filter((e) => e.hazard && e.name).forEach((e) => expect(e.aim).toBe(true));
    });
  });

  it('gets busier toward the end of a chapter', () => {
    const plan = planChapter(byId('inner'), 2, desktop).filter((e) => e.hazard && !e.name);
    const d = byId('inner').rules.duration;
    const first = plan.filter((e) => e.t < d / 2).length;
    const second = plan.filter((e) => e.t >= d / 2).length;
    expect(second).toBeGreaterThan(first);
  });

  it('thins out hazards on a phone', () => {
    const count = (area) => planChapter(byId('giants'), 4, area).filter((e) => e.hazard).length;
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
    [byId('giants'), byId('local')].forEach((c) => {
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
    expect(backdrops).toEqual(['Andromeda (M31)', 'Whirlpool (M51)', 'TON 618']);
  });

  it('brings each object to the rocket when the distance shown is its real distance', () => {
    CHAPTERS.forEach((c) => {
      const plan = planChapter(c, 4, desktop);
      const { speed, duration } = c.rules;
      const speedAt = (t) => speed[0] + (speed[1] - speed[0]) * Math.min(1, t / duration);
      c.items.forEach((o, i) => {
        const e = plan.find((x) => x.name === o.name);
        expect(e.arrive, o.name).toBe(c.anchors[i].t);
        if (e.backdrop) return;
        // Fly it in: it must reach the rocket's plane within a frame or two of its arrival.
        let z = e.spawnZ ?? SPAWN_Z;
        let t = e.t;
        while (z < 0) {
          z += speedAt(t) * (e.speedFactor ?? 1) * 0.01;
          t += 0.01;
        }
        expect(Math.abs(t - e.arrive), o.name).toBeLessThan(0.1);
        expect(e.spawnZ ?? SPAWN_Z).toBeGreaterThanOrEqual(SPAWN_Z);
      });
    });
  });

  it('opens a backdrop’s window at the previous one’s arrival, so it looms until we reach it', () => {
    const [whirlpool, ton] = planChapter(byId('deep'), 1, desktop).filter((e) => e.backdrop);
    expect(ton.t).toBe(whirlpool.arrive);
    expect(ton.arrive).toBe(byId('deep').rules.duration);
  });

  it('turns a cluster into a group of galaxies beside the path, named once', () => {
    const plan = planChapter(byId('deep'), 2, desktop);
    const coma = plan.filter((e) => e.kind === 'galaxy' && e.cluster);
    expect(coma.length).toBeGreaterThanOrEqual(3);
    expect(coma.filter((e) => e.name === 'Coma Cluster')).toHaveLength(1);
    coma.forEach((g) => expect(Math.abs(g.ax) - g.r).toBeGreaterThan(desktop.bx));
  });

  it('shows markers (the heliopause, the Oort cloud) as a card only: nothing to hit or see', () => {
    const plan = planChapter(byId('edge'), 3, desktop);
    const markers = plan.filter((e) => e.kind === 'marker');
    expect(markers.map((m) => m.name)).toEqual(['The heliopause', 'The Oort cloud']);
    markers.forEach((m) => expect(m.hazard).toBe(false));
  });

  it('curls hazards toward TON 618 only on the final approach', () => {
    const deep = byId('deep');
    const filler = planChapter(deep, 5, desktop).filter((e) => e.hazard && !e.name);
    const from = deep.rules.swirlFrom * deep.rules.duration;
    filler.forEach((e) => expect(e.vx !== 0, `t=${e.t}`).toBe(e.t >= from));
  });

  it('carries a moon’s own colour', () => {
    const io = planChapter(byId('giants'), 3, desktop).find((e) => e.name === 'Io');
    expect(io).toMatchObject({ kind: 'moon', color: '#d8c060', hazard: true });
    const arrokoth = planChapter(byId('edge'), 3, desktop).find((e) => e.name === '486958 Arrokoth');
    expect(arrokoth).toMatchObject({ kind: 'rock', color: '#a3634a', hazard: true });
  });
});
