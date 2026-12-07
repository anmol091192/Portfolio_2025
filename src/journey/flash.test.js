import { describe, expect, it } from 'vitest';
import { stopRange } from './ranges';
import { FLASH_START, flashStep, flashZone } from './flash';

const at = (id, sp) => {
  const [a, b] = stopRange(id);
  return a + (b - a) * sp;
};

describe('flash', () => {
  const run = (zones, opts) => {
    let state = FLASH_START;
    return zones.map((z) => {
      const r = flashStep(state, z, opts);
      state = r.state;
      return r.fire;
    });
  };

  it('maps progress to zones around the boundary', () => {
    expect(flashZone(at('apps', 0.9))).toBe('before');
    expect(flashZone(at('certificates', 0.3))).toBe('before');
    expect(flashZone(at('certificates', 0.7))).toBe('near');
    expect(flashZone(at('contact', 0.1))).toBe('after');
  });

  it('fires once per forward entry into the Singularity', () => {
    expect(run(['before', 'near', 'after'])).toEqual([false, false, true]);
    // Wobbling across the boundary does not strobe.
    expect(run(['before', 'near', 'after', 'near', 'after'])).toEqual([false, false, true, false, false]);
    // Going back before the black hole's second half re-arms it.
    expect(run(['near', 'after', 'near', 'before', 'near', 'after'])).toEqual([false, true, false, false, false, true]);
  });

  it('never fires on a jump straight to the end', () => {
    expect(run(['before', 'after'])).toEqual([false, false]);
  });

  it('never fires with reduced motion', () => {
    expect(run(['before', 'near', 'after'], { reducedMotion: true })).toEqual([false, false, false]);
  });
});
