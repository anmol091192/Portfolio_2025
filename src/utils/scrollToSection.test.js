import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { landingElement, landingTop, scrollToSection } from './scrollToSection';

function place(el, top) {
  el.getBoundingClientRect = () => ({ top, bottom: top + 100, left: 0, right: 0, width: 0, height: 100 });
}

function mockMotion(reduce) {
  window.matchMedia = (query) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  });
}

describe('scrollToSection', () => {
  const originalMatchMedia = window.matchMedia;
  let scrollTo;

  beforeEach(() => {
    document.body.innerHTML = `
      <section id="about"></section>
      <section id="home"><div id="liftoff"></div><div id="pad" data-landing></div></section>`;
    place(document.getElementById('about'), 100);
    place(document.getElementById('home'), 900);
    place(document.getElementById('liftoff'), 900);
    place(document.getElementById('pad'), 1700);
    window.scrollY = 0;
    scrollTo = vi.fn();
    window.scrollTo = scrollTo;
    mockMotion(false);
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    document.body.innerHTML = '';
  });

  it('smooth-scrolls to the section top', () => {
    expect(scrollToSection('about')).toBe(100);
    expect(scrollTo).toHaveBeenCalledWith({ top: 100, left: 0, behavior: 'smooth' });
  });

  it('lands on the [data-landing] element inside a section', () => {
    expect(landingElement('home').id).toBe('pad');
    scrollToSection('home');
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 1700 }));
  });

  it('accounts for the current scroll position', () => {
    window.scrollY = 500;
    expect(landingTop('about')).toBe(600);
  });

  it('works for any element id, e.g. the lift-off screen', () => {
    scrollToSection('liftoff');
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 900 }));
  });

  it('jumps without animation when the visitor prefers reduced motion', () => {
    mockMotion(true);
    scrollToSection('about');
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'auto' }));
  });

  it('jumps without animation when asked to be instant', () => {
    scrollToSection('about', { instant: true });
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'auto' }));
  });

  it('does nothing for an id that is not in the DOM', () => {
    expect(scrollToSection('apps')).toBeNull();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('scrollToSection with a duration (the launch scroll)', () => {
  const originalMatchMedia = window.matchMedia;
  const originalRaf = window.requestAnimationFrame;
  const originalCancel = window.cancelAnimationFrame;
  let frames;
  let now;
  let scrollTo;

  const step = (ms) => {
    now += ms;
    const queue = frames;
    frames = [];
    queue.forEach((cb) => cb(now));
  };
  const lastTop = () => scrollTo.mock.calls.at(-1)[0].top;

  beforeEach(() => {
    document.body.innerHTML = `<section id="home"><div id="liftoff"></div><div id="pad" data-landing></div></section>`;
    window.scrollY = 1000;
    place(document.getElementById('liftoff'), -1000); // document top 0, a screen-height above the pad
    now = 0;
    frames = [];
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    window.requestAnimationFrame = (cb) => frames.push(cb);
    window.cancelAnimationFrame = () => {
      frames = [];
    };
    scrollTo = vi.fn(({ top }) => {
      window.scrollY = top;
    });
    window.scrollTo = scrollTo;
    mockMotion(false);
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancel;
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('takes the whole duration to arrive, instead of a quick native smooth scroll', () => {
    expect(scrollToSection('liftoff', { duration: 4000 })).toBe(0);
    step(16);
    expect(scrollTo).not.toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }));
    step(2000 - 16);
    expect(lastTop()).toBeGreaterThan(1000 - 1000 * 0.75); // not there yet at the halfway mark
    expect(lastTop()).toBeLessThan(1000);
    step(2000);
    expect(lastTop()).toBe(0);
    expect(frames).toHaveLength(0); // stops once it arrives
  });

  it('starts slowly, like a rocket leaving the pad', () => {
    scrollToSection('liftoff', { duration: 4000 });
    step(400); // first tenth of the time
    expect(1000 - lastTop()).toBeLessThan(1000 * 0.02);
  });

  it('lets the visitor take over: a wheel or touch stops the tween', () => {
    scrollToSection('liftoff', { duration: 4000 });
    step(1000);
    const calls = scrollTo.mock.calls.length;
    window.dispatchEvent(new Event('wheel'));
    step(1000);
    step(1000);
    expect(scrollTo.mock.calls.length).toBe(calls);
  });

  it('still jumps straight there when the visitor prefers reduced motion', () => {
    mockMotion(true);
    scrollToSection('liftoff', { duration: 4000 });
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' });
    expect(frames).toHaveLength(0);
  });
});
