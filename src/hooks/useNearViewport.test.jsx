import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useNearViewport from './useNearViewport';
import afterLoad from '../utils/afterLoad';

const Probe = () => {
  const ref = useRef(null);
  const near = useNearViewport(ref);
  return <div ref={ref} data-near={String(near)} />;
};

describe('afterLoad', () => {
  afterEach(() => vi.useRealTimers());

  it('waits for the load event, then for idle time', () => {
    vi.useFakeTimers();
    const ready = vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
    const idle = window.requestIdleCallback;
    window.requestIdleCallback = undefined; // Safari path: a timeout
    const cb = vi.fn();
    afterLoad(cb);
    vi.advanceTimersByTime(1000);
    expect(cb).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    vi.advanceTimersByTime(300);
    expect(cb).toHaveBeenCalledTimes(1);
    ready.mockRestore();
    window.requestIdleCallback = idle;
  });

  it('can be cancelled before it runs', () => {
    vi.useFakeTimers();
    const cb = vi.fn();
    const cancel = afterLoad(cb); // jsdom is already 'complete'
    cancel();
    vi.advanceTimersByTime(2000);
    expect(cb).not.toHaveBeenCalled();
  });
});

describe('useNearViewport', () => {
  let observers;
  const OriginalIO = window.IntersectionObserver;
  beforeEach(() => {
    vi.useFakeTimers();
    observers = [];
    window.IntersectionObserver = class {
      constructor(cb, options) {
        this.cb = cb;
        this.options = options;
        this.disconnect = vi.fn();
        observers.push(this);
      }
      observe(el) {
        this.el = el;
      }
    };
  });
  afterEach(() => {
    window.IntersectionObserver = OriginalIO;
    vi.useRealTimers();
  });

  it('turns true once the element nears the viewport, after load, and stays true', () => {
    const { container } = render(<Probe />);
    const el = container.firstChild;
    expect(el.dataset.near).toBe('false');
    expect(observers).toHaveLength(0); // nothing is observed before load+idle
    act(() => vi.advanceTimersByTime(400));
    expect(observers).toHaveLength(1);
    expect(observers[0].options.rootMargin).toBe('150% 0px');
    act(() => observers[0].cb([{ isIntersecting: false }]));
    expect(el.dataset.near).toBe('false');
    act(() => observers[0].cb([{ isIntersecting: true }]));
    expect(el.dataset.near).toBe('true');
    expect(observers[0].disconnect).toHaveBeenCalled();
  });

  it('is simply true after load without IntersectionObserver', () => {
    window.IntersectionObserver = undefined;
    const { container } = render(<Probe />);
    act(() => vi.advanceTimersByTime(400));
    expect(container.firstChild.dataset.near).toBe('true');
  });
});
