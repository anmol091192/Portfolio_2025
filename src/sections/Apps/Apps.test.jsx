import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import content from '../../data/portfolioContent.json';
import Apps from './Apps';

describe('Apps', () => {
  it('renders one card per app plus the private-source note', () => {
    const { container } = render(<Apps />);
    expect(container.querySelectorAll('[data-app]')).toHaveLength(content.apps.items.length);
    for (const app of content.apps.items) {
      expect(screen.getByRole('link', { name: new RegExp(`^Launch ${app.name}`) })).toHaveAttribute('href', app.url);
    }
    expect(screen.getByText(content.apps.privateSourceNote)).toBeInTheDocument();
  });

  it('is the apps section with its heading', () => {
    render(<Apps />);
    expect(screen.getByRole('region', { name: content.apps.title })).toHaveAttribute('id', 'apps');
  });
});
