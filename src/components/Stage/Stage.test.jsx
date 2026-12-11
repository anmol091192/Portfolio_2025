import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Backdrop } from './Stage';

// The stop is on screen: the observer reports it at once, so the photo loads.
beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb) {
        this.cb = cb;
      }
      observe() {
        this.cb([{ isIntersecting: true }]);
      }
      disconnect() {}
    }
  );
});
afterEach(() => vi.unstubAllGlobals());

const robotPick = {
  src: '/assets/images/gallery/webb-potm2610a.webp',
  srcMobile: '/assets/images/gallery/webb-potm2610a-portrait.webp',
  focal: { x: 0.25, y: 0.4 },
  focalMobile: { x: 0.6, y: 0.4 },
};

const backdrop = async (image) => {
  const { container } = render(<Backdrop scene="jwst" image={image} />);
  await waitFor(() => expect(container.querySelector('img').getAttribute('src')).toBeTruthy());
  return container;
};

describe('Backdrop photo', () => {
  it('serves portrait screens the portrait crop, framed on its own focal point', async () => {
    const c = await backdrop(robotPick);
    const source = c.querySelector('picture > source');
    expect(source).toHaveAttribute('media', '(max-aspect-ratio: 4/5)');
    expect(source).toHaveAttribute('srcset', robotPick.srcMobile);
    const img = c.querySelector('picture > img');
    expect(img).toHaveAttribute('src', robotPick.src);
    expect(img.style.getPropertyValue('--fx')).toBe('25%');
    expect(img.style.getPropertyValue('--fy')).toBe('40%');
    expect(img.style.getPropertyValue('--mfx')).toBe('60%');
    expect(img).toHaveAttribute('data-portrait', '');
  });

  it('shows a single file the same way on every screen', async () => {
    const c = await backdrop({ src: '/assets/images/background/ring-nebula.webp', srcMobile: null, focal: { x: 0.5, y: 0.5 } });
    expect(c.querySelector('source')).toBeNull();
    const img = c.querySelector('img');
    expect(img).not.toHaveAttribute('data-portrait');
    expect(img.style.getPropertyValue('--fx')).toBe('50%');
  });

  it('tells the 3D backdrop which photo it shows', async () => {
    const c = await backdrop(robotPick);
    expect(c.querySelector('[data-backdrop="jwst"]')).toHaveAttribute('data-src', robotPick.src);
  });
});
