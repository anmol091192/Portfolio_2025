import { describe, expect, it } from 'vitest';
import { bestOf, maxScore, SCORE, validateRun } from './score';

describe('maxScore', () => {
  it('is a few thousand points: reachable, but only by a very good run', () => {
    expect(maxScore()).toBeGreaterThan(3000);
    expect(maxScore()).toBeLessThan(30000);
  });
});

describe('validateRun', () => {
  it('accepts a plausible run and cleans it', () => {
    expect(validateRun({ score: 1200, time: 95.234, won: false, extra: 'x' })).toEqual({ ok: true, run: { score: 1200, time: 95.2, won: false } });
  });

  it('rejects junk', () => {
    expect(validateRun(null).ok).toBe(false);
    expect(validateRun({ score: '900', time: 50 }).ok).toBe(false);
    expect(validateRun({ score: 12.5, time: 50 }).ok).toBe(false);
    expect(validateRun({ score: -4, time: 50 }).ok).toBe(false);
    expect(validateRun({ score: 100, time: 0 }).ok).toBe(false);
    expect(validateRun({ score: 100, time: Infinity }).ok).toBe(false);
  });

  it('rejects scores no run could reach', () => {
    expect(validateRun({ score: maxScore() + 1, time: 3000, won: true })).toMatchObject({ ok: false, reason: 'score above the maximum' });
    expect(validateRun({ score: 5000, time: 3, won: false })).toMatchObject({ ok: false, reason: 'score too high for the time flown' });
  });

  it('counts the finishing bonus only for a finished run', () => {
    const bonus = SCORE.finish + SCORE.shields * SCORE.shield;
    expect(validateRun({ score: bonus + 10, time: 1, won: true }).ok).toBe(true);
    expect(validateRun({ score: bonus + 10, time: 1, won: false }).ok).toBe(false);
  });
});

describe('bestOf', () => {
  const now = new Date('2026-12-12T10:00:00Z');

  it('keeps the higher score, dated', () => {
    expect(bestOf(null, { score: 500, won: false }, now)).toEqual({ score: 500, won: false, at: '2026-12-12' });
    const current = { score: 900, won: true, at: '2026-12-01' };
    expect(bestOf(current, { score: 800, won: false }, now)).toBe(current);
    expect(bestOf(current, { score: 901, won: false }, now)).toEqual({ score: 901, won: false, at: '2026-12-12' });
  });
});
