import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App, { RENDERED_SECTIONS } from './App';
import { SECTION_ORDER } from './hooks/useActiveSection';

describe('App', () => {
  // Guards the bottom-up rule: the DOM lists sections top-to-bottom, which is
  // the reverse of the narrative order the visitor scrolls through.
  it('renders the sections in reverse narrative order', () => {
    const { container } = render(<App />);
    const ids = [...container.querySelectorAll('main#main-content > section')].map((s) => s.id);
    expect(ids.reverse()).toEqual(RENDERED_SECTIONS);
  });

  it('renders every journey stop, in SECTION_ORDER', () => {
    expect(RENDERED_SECTIONS).toEqual(SECTION_ORDER);
  });

  it('replaces the altitude gauge with the mission rail', () => {
    const { getByRole } = render(<App />);
    expect(getByRole('navigation', { name: 'Journey' })).toBeInTheDocument();
  });

  it('has a skip link to the main content', () => {
    const { getByRole } = render(<App />);
    expect(getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main-content');
  });
});
