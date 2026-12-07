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
