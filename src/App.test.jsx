import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';
import { SECTION_ORDER } from './hooks/useActiveSection';

describe('App', () => {
  // Guards the bottom-up rule: the DOM lists sections top-to-bottom, which is
  // the reverse of the narrative order the visitor scrolls through.
  it('renders the sections in reverse narrative order', () => {
    const { container } = render(<App />);
    const ids = [...container.querySelectorAll('main#main-content > section')].map((s) => s.id);
    expect(ids.reverse()).toEqual(SECTION_ORDER);
  });

  it('has a skip link to the main content', () => {
    const { getByRole } = render(<App />);
    expect(getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main-content');
  });
});
