import { afterEach, describe, expect, it, vi } from 'vitest';
import { subscribe } from './useScrollProgress';

describe('scroll singleton', () => {
  afterEach(() => vi.restoreAllMocks());

  it('adds one window listener for many subscribers and removes it after the last', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const offA = subscribe(() => {});
    const offB = subscribe(() => {});
    expect(add.mock.calls.filter(([e]) => e === 'scroll')).toHaveLength(1);
    offA();
    expect(remove.mock.calls.filter(([e]) => e === 'scroll')).toHaveLength(0);
    offB();
    expect(remove.mock.calls.filter(([e]) => e === 'scroll')).toHaveLength(1);
  });

  it('fans one scroll burst out to subscribers once per frame', () => {
    const frames = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => frames.push(cb));
    const cb = vi.fn();
    const off = subscribe(cb);
    window.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('scroll'));
    expect(frames).toHaveLength(1);
    frames[0]();
    expect(cb).toHaveBeenCalledTimes(1);
    off();
  });
});
