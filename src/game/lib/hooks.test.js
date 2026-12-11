import { describe, expect, it } from 'vitest';
import { readGameHooks } from './hooks';

describe('readGameHooks', () => {
  it('starts at a chapter (1-based in the URL) and turns collisions off', () => {
    expect(readGameHooks('?chapter=5&god', true, 7)).toEqual({ chapter: 4, god: true });
    expect(readGameHooks('', true, 7)).toEqual({ chapter: null, god: false });
  });

  it('ignores chapters that do not exist', () => {
    expect(readGameHooks('?chapter=0', true, 7).chapter).toBeNull();
    expect(readGameHooks('?chapter=8', true, 7).chapter).toBeNull();
    expect(readGameHooks('?chapter=two', true, 7).chapter).toBeNull();
  });

  it('is inert in production builds', () => {
    expect(readGameHooks('?chapter=3&god', false, 7)).toEqual({ chapter: null, god: false });
  });
});
