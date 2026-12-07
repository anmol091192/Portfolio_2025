import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Drive the reading directly: the flash only cares about the zone sequence.
let setZone;
vi.mock('../../hooks/useJourneyReading', async () => {
  const { useState } = await import('react');
  const useZone = () => {
    const [zone, set] = useState('before');
    setZone = set;
    return zone;
  };
  return { default: useZone };
});

const { default: SingularityFlash } = await import('./SingularityFlash');

const originalMatchMedia = window.matchMedia;
const mockReducedMotion = (reduce) => {
  window.matchMedia = (q) => ({ matches: reduce && q.includes('reduce'), addEventListener() {}, removeEventListener() {} });
};

describe('SingularityFlash', () => {
  let animate;
  beforeEach(() => {
    document.documentElement.dataset.webgl = 'on';
    animate = vi.fn();
    HTMLElement.prototype.animate = animate;
  });
  afterEach(() => {
    delete document.documentElement.dataset.webgl;
    delete HTMLElement.prototype.animate;
    window.matchMedia = originalMatchMedia;
  });

  const cross = (...zones) => zones.forEach((z) => act(() => setZone(z)));

  it('flashes once as the visitor crosses from the black hole into the Singularity', () => {
    mockReducedMotion(false);
    const { container } = render(<SingularityFlash />);
    const flash = container.querySelector('[data-flash]');
    expect(flash).toHaveAttribute('aria-hidden', 'true');
    cross('near', 'after');
    expect(animate).toHaveBeenCalledTimes(1);
    expect(flash.dataset.count).toBe('1');
    cross('near', 'after');
    expect(animate).toHaveBeenCalledTimes(1);
  });

  it('does not flash without the WebGL ending', () => {
    mockReducedMotion(false);
    document.documentElement.dataset.webgl = 'off';
    render(<SingularityFlash />);
    cross('near', 'after');
    expect(animate).not.toHaveBeenCalled();
  });

  it('renders no flash element at all with reduced motion', () => {
    mockReducedMotion(true);
    const { container } = render(<SingularityFlash />);
    cross('near', 'after');
    expect(container.querySelector('[data-flash]')).toBeNull();
    expect(animate).not.toHaveBeenCalled();
  });
});
