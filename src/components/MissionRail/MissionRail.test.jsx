import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JOURNEY } from '../../journey/config';

let active = 'home';
vi.mock('../../hooks/useActiveSection', () => ({ default: () => active }));

import MissionRail from './MissionRail';

afterEach(() => {
  active = 'home';
});

describe('MissionRail', () => {
  it('is a Journey nav with one stop per JOURNEY entry, in order', () => {
    render(<MissionRail />);
    const nav = screen.getByRole('navigation', { name: 'Journey' });
    const names = within(nav).getAllByRole('button').map((b) => b.textContent);
    expect(names).toEqual(JOURNEY.map((s) => s.label));
  });

  it('marks the active stop as the current step and earlier stops as done', () => {
    active = 'projects';
    render(<MissionRail />);
    const current = screen.getByRole('button', { name: 'PROJECTS' });
    expect(current).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('button', { name: 'ABOUT' })).toHaveAttribute('data-state', 'done');
    expect(screen.getByRole('button', { name: 'LIVE APPS' })).toHaveAttribute('data-state', 'todo');
    expect(screen.getAllByRole('button').filter((b) => b.hasAttribute('aria-current'))).toHaveLength(1);
  });

  it('navigates on click, Enter and Space', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    render(<MissionRail onNavigate={onNavigate} />);
    await user.click(screen.getByRole('button', { name: 'ABOUT' }));
    screen.getByRole('button', { name: 'EXPERIENCE' }).focus();
    await user.keyboard('{Enter}');
    screen.getByRole('button', { name: 'CERTIFICATES' }).focus();
    await user.keyboard(' ');
    expect(onNavigate.mock.calls.map((c) => c[0])).toEqual(['about', 'experience', 'certificates']);
  });

  it('switches to the gold accent for the ending', () => {
    active = 'certificates';
    const { rerender } = render(<MissionRail />);
    expect(screen.getByRole('navigation')).toHaveAttribute('data-accent', 'gold');
    active = 'about';
    rerender(<MissionRail />);
    expect(screen.getByRole('navigation')).toHaveAttribute('data-accent', 'blue');
  });

  it('shows the current stop name for the phone top bar', () => {
    active = 'experience';
    const { container } = render(<MissionRail />);
    expect(container.querySelector('.rail__current')).toHaveTextContent('03 / 07 · Experience');
  });
});
