import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { within } from '@testing-library/react';
import App, { RENDERED_SECTIONS } from './App';
import content from './data/portfolioContent.json';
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

  // Recruiter check (Phase 9): the footer sits just under the launch pad, so
  // a visitor can get in touch without flying the journey to the contact stop.
  it('offers email, LinkedIn and GitHub in the footer', () => {
    const { getByRole } = render(<App />);
    const footer = within(getByRole('contentinfo'));
    expect(footer.getByRole('link', { name: content.contact.links.email })).toHaveAttribute('href', `mailto:${content.personal.email}`);
    expect(footer.getByRole('link', { name: content.contact.links.linkedin })).toHaveAttribute('href', content.personal.linkedin);
    expect(footer.getByRole('link', { name: content.contact.links.github })).toHaveAttribute('href', content.personal.github);
  });
});
