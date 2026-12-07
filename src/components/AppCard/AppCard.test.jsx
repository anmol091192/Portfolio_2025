import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AppCard from './AppCard';

const todoApp = {
  id: 'steadfast',
  name: 'Steadfast',
  tagline: 'A private journal.',
  url: 'https://steadfast.anmolk.dev',
  screenshot: '/assets/images/apps/steadfast.webp',
  status: 'TODO: Live / Beta',
  techStack: ['TODO'],
  highlights: ['TODO: 2–3 one-line features'],
};

describe('AppCard', () => {
  it('opens the app in a new tab safely, named after the app', () => {
    render(<AppCard app={todoApp} />);
    const link = screen.getByRole('link', { name: /^Launch Steadfast/ });
    expect(link).toHaveAttribute('href', 'https://steadfast.anmolk.dev');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveAccessibleDescription('Opens in a new tab');
  });

  it('never renders TODO placeholders', () => {
    const { container } = render(<AppCard app={todoApp} />);
    expect(container.textContent).not.toMatch(/TODO/i);
    expect(screen.queryByRole('list', { name: /tech stack/ })).toBeNull();
  });

  it('renders real status, tech and highlights', () => {
    render(<AppCard app={{ ...todoApp, status: 'Live', techStack: ['React'], highlights: ['Fast'] }} />);
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Steadfast tech stack' })).toHaveTextContent('React');
    expect(screen.getByText('Fast')).toBeInTheDocument();
  });

  it('shows the description only when there are no highlights', () => {
    const base = { id: 'x', name: 'X', tagline: 't', url: 'https://x.anmolk.dev', description: 'Long description' };
    const { rerender } = render(<AppCard app={{ ...base, highlights: ['One'] }} />);
    expect(screen.queryByText('Long description')).not.toBeInTheDocument();
    rerender(<AppCard app={{ ...base, highlights: [] }} />);
    expect(screen.getByText('Long description')).toBeInTheDocument();
  });

  it('swaps in a placeholder when the screenshot fails to load', () => {
    const { container } = render(<AppCard app={todoApp} />);
    fireEvent.error(screen.getByRole('img', { name: 'Screenshot of Steadfast' }));
    expect(container.querySelector('[data-placeholder]')).toHaveTextContent('Steadfast');
    expect(screen.queryByRole('img')).toBeNull();
  });
});
