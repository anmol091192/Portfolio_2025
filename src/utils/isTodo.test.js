import { describe, expect, it } from 'vitest';
import { isTodo, shown, shownList } from './isTodo';

describe('isTodo', () => {
  it.each([
    ['TODO', true],
    ['TODO: Live / Beta', true],
    ['  todo later', true],
    ['Live', false],
    ['Not a TODO', false],
    ['', false],
    [null, false],
    [undefined, false],
    [42, false],
  ])('%j -> %s', (value, expected) => {
    expect(isTodo(value)).toBe(expected);
  });
});

describe('shown / shownList', () => {
  it('hides empty and TODO values', () => {
    expect(shown('Live')).toBe('Live');
    expect(shown('TODO: x')).toBeUndefined();
    expect(shown('')).toBeUndefined();
    expect(shown(null)).toBeUndefined();
  });
  it('filters lists and tolerates non-arrays', () => {
    expect(shownList(['React', 'TODO', '', 'Vite'])).toEqual(['React', 'Vite']);
    expect(shownList(undefined)).toEqual([]);
  });
});
