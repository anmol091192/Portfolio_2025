import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import useActiveSection, { SECTION_ORDER } from './useActiveSection';

function Probe() {
  return <span data-testid="active">{useActiveSection()}</span>;
}

describe('useActiveSection', () => {
  const original = window.IntersectionObserver;
  afterEach(() => {
    window.IntersectionObserver = original;
    document.body.innerHTML = '';
  });

  it('observes only the SECTION_ORDER ids that exist in the DOM', () => {
    const observed = [];
    window.IntersectionObserver = class {
      observe(el) {
        observed.push(el.id);
      }
      disconnect() {}
    };
    // Every section except 'apps' (the journey can name a stop before its
    // section exists; the hook must skip it rather than throw).
    for (const id of SECTION_ORDER.filter((s) => s !== 'apps')) {
      const el = document.createElement('section');
      el.id = id;
      document.body.appendChild(el);
    }

    render(<Probe />);

    expect(observed).toEqual(SECTION_ORDER.filter((s) => s !== 'apps'));
  });

  it('starts on home', () => {
    window.IntersectionObserver = class {
      observe = vi.fn();
      disconnect() {}
    };
    const { getByTestId } = render(<Probe />);
    expect(getByTestId('active')).toHaveTextContent('home');
  });
});
