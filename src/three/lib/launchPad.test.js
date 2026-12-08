import { describe, expect, it } from 'vitest';
import { JOURNEY } from '../../journey/config';
import { GROUND_TOP, groundY, padLayout, TOWER } from './launchPad';

const pad = JOURNEY.find((s) => s.id === 'home').rocket;
const nozzle = pad.y + (pad.h * (470 - 350)) / 700; // engine bell bottom (RocketSvg y = 470)
const finTip = pad.y + (pad.h * (452 - 350)) / 700; // fin tips (RocketSvg y = 452)
const ys = (poly) => poly.map(([, y]) => y);
const xs = (poly) => poly.map(([x]) => x);
const ASPECTS = [1024 / 1366, 1280 / 800, 1440 / 900, 1920 / 1080, 2560 / 1080];

describe('groundY', () => {
  it('is the top of the curved horizon: highest in the middle, lower toward the edges', () => {
    expect(groundY(0.5, 1.6)).toBeCloseTo(GROUND_TOP);
    expect(groundY(0.74, 1.6)).toBeGreaterThan(GROUND_TOP);
    expect(groundY(0.9, 1.6)).toBeGreaterThan(groundY(0.74, 1.6));
  });
});

describe('padLayout', () => {
  it('rests the engine bell on the launch table, so the rocket stands instead of hovering', () => {
    const { table } = padLayout(1.6);
    expect(Math.min(...ys(table))).toBeCloseTo(nozzle, 3);
  });

  it('holds the rocket down under each fin tip', () => {
    const { clamps } = padLayout(1.6);
    expect(clamps).toHaveLength(2);
    for (const c of clamps) {
      expect(Math.min(...ys(c))).toBeLessThanOrEqual(finTip + 0.001);
      expect(Math.max(...ys(c))).toBeCloseTo(nozzle, 3);
    }
  });

  it('stacks table, mount and hardstand with no gaps', () => {
    const { table, mount, hardstand } = padLayout(1.6);
    expect(Math.min(...ys(mount))).toBeCloseTo(Math.max(...ys(table)), 5);
    expect(Math.min(...ys(hardstand))).toBeCloseTo(Math.max(...ys(mount)), 5);
  });

  it('seats the hardstand on the ground at every desktop aspect: its base reaches below the horizon', () => {
    for (const aspect of ASPECTS) {
      const { hardstand } = padLayout(aspect);
      const base = hardstand.filter(([, y]) => y > 0.85);
      expect(base.length).toBeGreaterThanOrEqual(2);
      for (const [x, y] of base) expect(y, `aspect ${aspect}`).toBeGreaterThan(groundY(x, aspect));
    }
  });

  it('stands the tower on the hardstand', () => {
    for (const aspect of ASPECTS) {
      const { hardstand, deckY } = padLayout(aspect);
      expect(deckY).toBeCloseTo(Math.min(...ys(hardstand)));
      const top = hardstand.filter(([, y]) => y === deckY);
      expect(TOWER.x, `aspect ${aspect}`).toBeGreaterThan(Math.min(...xs(top)));
      expect(TOWER.x, `aspect ${aspect}`).toBeLessThan(Math.max(...xs(top)));
    }
  });

  it('can extend the hardstand to the bottom of the screen for the static pad, whose ground covers it', () => {
    const { hardstand } = padLayout(1.6, { toBottom: true });
    expect(Math.max(...ys(hardstand))).toBe(1);
  });
});
