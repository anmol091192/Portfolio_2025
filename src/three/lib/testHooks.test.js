import { describe, expect, it } from 'vitest';
import { readTestHooks } from './testHooks';

describe('readTestHooks', () => {
  it('reads ?p= and ?freeze when enabled', () => {
    expect(readTestHooks('?p=0.42&freeze', true)).toEqual({ p: 0.42, freeze: true, debug: false, tier: null });
    expect(readTestHooks('?debug', true).debug).toBe(true);
    expect(readTestHooks('?freeze=1', true)).toEqual({ p: null, freeze: true, debug: false, tier: null });
  });

  it('pins a known quality tier only', () => {
    expect(readTestHooks('?tier=low', true).tier).toBe('low');
    expect(readTestHooks('?tier=high', true).tier).toBe('high');
    expect(readTestHooks('?tier=ultra', true).tier).toBeNull();
  });

  it('clamps p and ignores junk', () => {
    expect(readTestHooks('?p=7', true).p).toBe(1);
    expect(readTestHooks('?p=-1', true).p).toBe(0);
    expect(readTestHooks('?p=abc', true).p).toBeNull();
    expect(readTestHooks('?p=', true).p).toBeNull();
  });

  it('is inert in production builds', () => {
    expect(readTestHooks('?p=0.5&freeze&debug&tier=low', false)).toEqual({ p: null, freeze: false, debug: false, tier: null });
  });
});
