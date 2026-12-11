import { describe, expect, it } from 'vitest';
import { cameraAt, dragTarget, halfView, projectToNdc, hits, MAX_SPEED, playArea, pointerTarget, ROCKET_BOX, steer } from './flight';

const desktop = playArea(16 / 9);
const phone = playArea(390 / 844);

describe('playArea', () => {
  it('is wide on desktop and narrow on a portrait phone, never wider than the screen', () => {
    expect(desktop.bx).toBeGreaterThan(phone.bx * 2.5);
    expect(desktop.by).toBe(phone.by);
    expect(phone.bx).toBeLessThan(halfView(390 / 844).w);
    expect(desktop.bx).toBeLessThanOrEqual(6);
  });

  it('shrinks objects and thins hazards on narrow screens', () => {
    expect(desktop.k).toBe(1);
    expect(desktop.density).toBe(1);
    expect(phone.k).toBeGreaterThanOrEqual(0.7);
    expect(phone.k).toBeLessThan(1);
    expect(phone.density).toBeLessThan(0.6);
  });

  it('keeps the whole play area on screen, below the sky ahead', () => {
    [16 / 9, 4 / 3, 390 / 844].forEach((aspect) => {
      const area = playArea(aspect);
      [-1, 1].forEach((sx) =>
        [-1, 1].forEach((sy) => {
          const corner = { x: sx * area.bx, y: sy * area.by, z: 0 };
          const ndc = projectToNdc(corner, cameraAt(corner), aspect);
          expect(Math.abs(ndc.x)).toBeLessThan(0.95);
          expect(Math.abs(ndc.y)).toBeLessThan(0.8);
        })
      );
    });
    // The rocket at rest sits a little below the middle; the horizon is above it.
    expect(projectToNdc({ x: 0, y: 0, z: 0 }, cameraAt({ x: 0, y: 0 }), 16 / 9).y).toBeLessThan(-0.1);
    expect(projectToNdc({ x: 0, y: 0, z: -170 }, cameraAt({ x: 0, y: 0 }), 16 / 9).y).toBeGreaterThan(0.1);
  });
});

describe('steer', () => {
  const still = () => ({ x: 0, y: 0, vx: 0, vy: 0 });

  it('flies toward a pointer target and settles on it', () => {
    const r = still();
    for (let i = 0; i < 120; i += 1) steer(r, { target: { x: 2, y: 1 } }, 1 / 60, desktop);
    expect(r.x).toBeCloseTo(2, 1);
    expect(r.y).toBeCloseTo(1, 1);
  });

  it('moves with the keys and never exceeds its top speed', () => {
    const r = still();
    for (let i = 0; i < 30; i += 1) {
      steer(r, { ax: 1, ay: -1 }, 1 / 60, desktop);
      expect(Math.hypot(r.vx, r.vy)).toBeLessThanOrEqual(MAX_SPEED + 1e-9);
    }
    expect(r.x).toBeGreaterThan(0);
    expect(r.y).toBeLessThan(0);
  });

  it('stays inside the play area and stops pushing into the edge', () => {
    const r = still();
    for (let i = 0; i < 300; i += 1) steer(r, { ax: 1, ay: 1 }, 1 / 60, phone);
    expect(r.x).toBeCloseTo(phone.bx, 5);
    expect(r.y).toBeCloseTo(phone.by, 5);
    expect(r.vx).toBe(0);
    expect(r.vy).toBe(0);
  });

  it('drifts to a stop with no input', () => {
    const r = { x: 0, y: 0, vx: 5, vy: 0 };
    for (let i = 0; i < 60; i += 1) steer(r, {}, 1 / 60, desktop);
    expect(Math.abs(r.vx)).toBeLessThan(0.01);
  });
});

describe('hits', () => {
  const rocket = { x: 0, y: 0 };

  it('hits an object crossing the rocket and misses one that passes beside it', () => {
    expect(hits(rocket, { x: 0.2, y: 0, z: 0, r: 0.3 }, 1)).toBe(true);
    expect(hits(rocket, { x: 1.2, y: 0, z: 0, r: 0.3 }, 1)).toBe(false);
  });

  it('only counts objects level with the rocket along the flight path', () => {
    expect(hits(rocket, { x: 0, y: 0, z: -6, r: 0.4 }, 1)).toBe(false);
    expect(hits(rocket, { x: 0, y: 0, z: 4, r: 0.4 }, 1)).toBe(false);
    expect(hits(rocket, { x: 0, y: 0, z: ROCKET_BOX.front, r: 0.1 }, 1)).toBe(true);
  });

  it('is forgiving: a graze of the outer edge does not count', () => {
    const edge = ROCKET_BOX.hitR + 0.3;
    expect(hits(rocket, { x: edge - 0.01, y: 0, z: 0, r: 0.3 }, 1)).toBe(false);
  });

  it('scales with the screen (smaller rocket on phones)', () => {
    const o = { x: 0.38, y: 0, z: 0, r: 0.3 };
    expect(hits(rocket, o, 1)).toBe(true);
    expect(hits(rocket, o, 0.7)).toBe(false);
  });
});

describe('pointer input', () => {
  it('puts the rocket under a mouse pointer, once the camera has followed it there', () => {
    [
      [0, 0],
      [0.5, -0.5],
      [-0.8, 0.3],
    ].forEach(([nx, ny]) => {
      const t = pointerTarget(nx, ny, 16 / 9);
      const ndc = projectToNdc({ ...t, z: 0 }, cameraAt(t), 16 / 9);
      expect(ndc.x).toBeCloseTo(nx, 3);
      expect(ndc.y).toBeCloseTo(ny, 3);
    });
  });

  it('moves the rocket by a finger drag, a bit more than the finger, so the finger never hides it', () => {
    const t = dragTarget({ x: 0, y: 0 }, 100, -50, 800);
    expect(t.x).toBeGreaterThan(0);
    expect(t.y).toBeGreaterThan(0); // screen y grows downward
    const { h } = halfView(1);
    expect(t.x).toBeGreaterThan((100 / 800) * 2 * h);
  });
});
