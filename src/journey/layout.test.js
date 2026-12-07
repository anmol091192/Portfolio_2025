import { afterEach, describe, expect, it } from 'vitest';
import { measureLayout } from './layout';

const box = (top, height) => () => ({ top, height, bottom: top + height, left: 0, right: 0, width: 0, x: 0, y: top });

describe('measureLayout', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('returns document-relative boxes and the landing point, skipping missing sections', () => {
    document.body.innerHTML = '<section id="a"></section><section id="home"><div data-landing></div></section>';
    document.getElementById('a').getBoundingClientRect = box(-100, 800);
    document.getElementById('home').getBoundingClientRect = box(700, 1600);
    document.querySelector('[data-landing]').getBoundingClientRect = box(1500, 800);
    Object.defineProperty(window, 'scrollY', { value: 100, configurable: true });

    const layout = measureLayout([{ id: 'home' }, { id: 'a' }, { id: 'missing' }]);
    expect(layout).toEqual([
      { id: 'home', top: 800, height: 1600, landingTop: 1600 },
      { id: 'a', top: 0, height: 800 },
    ]);
  });
});
