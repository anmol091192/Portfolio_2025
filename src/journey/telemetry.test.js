import { describe, expect, it } from 'vitest';
import { IGNITION_SP, telemetry } from './telemetry';
import { TAKEOFF } from '../three/lib/liftoff';

describe('telemetry', () => {
  it('starts at T+ 00:00 and altitude 0 on the pad', () => {
    const t = telemetry(0);
    expect(t.t).toBe('T+ 00:00');
    expect(t.altKm).toBe(0);
    expect(t.velKmh).toBe(0);
    expect(telemetry(0.01).t).toBe('T+ 00:00'); // before ignition
  });

  it('never decreases with progress', () => {
    let prev = telemetry(0);
    for (let i = 1; i <= 1000; i += 1) {
      const next = telemetry(i / 1000);
      expect(next.seconds).toBeGreaterThanOrEqual(prev.seconds);
      expect(next.altKm).toBeGreaterThanOrEqual(prev.altKm);
      expect(next.velKmh).toBeGreaterThanOrEqual(prev.velKmh);
      prev = next;
    }
  });

  it('formats every reading at a fixed width', () => {
    const widths = new Set();
    for (let i = 0; i <= 100; i += 1) {
      const t = telemetry(i / 100);
      widths.add(`${t.t.length}/${t.alt.length}/${t.vel.length}`);
    }
    expect([...widths]).toEqual(['8/9/10']);
  });

  it('clamps out-of-range progress', () => {
    expect(telemetry(-1).t).toBe('T+ 00:00');
    expect(telemetry(2).t).toBe('T+ 59:59');
    expect(telemetry(NaN).t).toBe('T+ 00:00');
  });
});

describe('ignition', () => {
  it('starts the clock exactly when the lift-off timeline does', () => {
    expect(IGNITION_SP).toBe(TAKEOFF.start);
  });
});
