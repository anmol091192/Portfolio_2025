import { describe, expect, it } from 'vitest';
import { ARM_MAX, liftoff, liftoffAt, TAKEOFF, takeoffClock } from './liftoff';

describe('liftoff', () => {
  it('is all at rest before 0.5', () => {
    for (const sp of [0, 0.2, 0.49, 0.5]) {
      expect(liftoff(sp, { tier: 'high' })).toEqual({
        flash: 0, flame: 0, smoke: 0, shake: 0, armAngle: 0, groundOffset: 0, skyMix: 0, streaks: 0,
      });
    }
  });

  it('swings the arm and drops the ground monotonically over 0.5..1', () => {
    let prev = liftoff(0.5);
    for (let i = 1; i <= 500; i += 1) {
      const next = liftoff(0.5 + i / 1000);
      expect(next.armAngle).toBeGreaterThanOrEqual(prev.armAngle);
      expect(next.groundOffset).toBeGreaterThanOrEqual(prev.groundOffset);
      prev = next;
    }
    expect(liftoff(1).armAngle).toBe(ARM_MAX);
    expect(liftoff(1).groundOffset).toBeGreaterThan(1); // fully below the frame
  });

  it('mixes the sky from dusk on the pad to space at the end of home', () => {
    expect(liftoff(0).skyMix).toBe(0);
    expect(liftoff(1).skyMix).toBe(1);
  });

  it('shows speed streaks only during the climb', () => {
    expect(liftoff(0.85).streaks).toBe(1);
    expect(liftoff(1).streaks).toBe(0);
  });

  it('flashes once at ignition and smoke billows then thins', () => {
    expect(liftoff(0.53).flash).toBe(1);
    expect(liftoff(0.7).flash).toBe(0);
    expect(liftoff(0.75).smoke).toBeGreaterThan(0.9);
    expect(liftoff(1).smoke).toBe(0);
  });

  it('only shakes on the high tier and never with reduced motion', () => {
    expect(liftoff(0.56, { tier: 'high' }).shake).toBe(1);
    expect(liftoff(0.56, { tier: 'medium' }).shake).toBe(0);
    expect(liftoff(0.56, { tier: 'low' }).shake).toBe(0);
    expect(liftoff(0.56, { tier: 'high', reducedMotion: true }).shake).toBe(0);
  });

  it('is reversible: the same input always gives the same output', () => {
    const forward = [0.55, 0.7, 0.9].map((sp) => liftoff(sp, { tier: 'high' }));
    const back = [0.9, 0.7, 0.55].map((sp) => liftoff(sp, { tier: 'high' })).reverse();
    expect(back).toEqual(forward);
  });

  it('treats junk as the pad', () => {
    expect(liftoff(NaN).groundOffset).toBe(0);
  });
});

describe('liftoffAt (Home progress -> take-off)', () => {
  it('rests on the pad and finishes when the lift-off screen is centred', () => {
    expect(takeoffClock(0)).toBe(0.5);
    expect(takeoffClock(TAKEOFF.start)).toBe(0.5);
    expect(takeoffClock(TAKEOFF.end)).toBe(1);
    expect(takeoffClock(1)).toBe(1);
    expect(liftoffAt(0).groundOffset).toBe(0);
    expect(liftoffAt(TAKEOFF.end).skyMix).toBe(1);
  });

  it('is monotonic in Home progress', () => {
    let prev = takeoffClock(0);
    for (let i = 1; i <= 100; i += 1) {
      const next = takeoffClock(i / 100);
      expect(next).toBeGreaterThanOrEqual(prev);
      prev = next;
    }
  });
});
