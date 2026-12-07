import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@emailjs/browser', () => ({ default: { send: vi.fn() } }));
vi.mock('../../utils/scrollToSection', () => ({ scrollToSection: vi.fn() }));

import emailjs from '@emailjs/browser';
import { scrollToSection } from '../../utils/scrollToSection';
import Contact, { buildMailto, validate } from './Contact';

async function fillAndSubmit(user) {
  await user.type(screen.getByLabelText('Name'), 'Ada');
  await user.type(screen.getByLabelText('Email'), 'ada@example.com');
  await user.type(screen.getByLabelText('Subject'), 'Hello');
  await user.type(screen.getByLabelText('Message'), 'Hi there');
  await user.click(screen.getByRole('button', { name: /send message/i }));
}

describe('Contact', () => {
  beforeEach(() => {
    emailjs.send.mockReset();
  });

  it('shows the mailto fallback instead of throwing when VITE_EMAILJS_* are missing', async () => {
    vi.stubEnv('VITE_EMAILJS_SERVICE_ID', '');
    vi.stubEnv('VITE_EMAILJS_TEMPLATE_ID', '');
    vi.stubEnv('VITE_EMAILJS_PUBLIC_KEY', '');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<Contact />);

    await fillAndSubmit(user);

    expect(emailjs.send).not.toHaveBeenCalled();
    expect(await screen.findByRole('alert')).toHaveTextContent('email me directly');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('sends through EmailJS with the configured keys and shows success', async () => {
    vi.stubEnv('VITE_EMAILJS_SERVICE_ID', 'svc');
    vi.stubEnv('VITE_EMAILJS_TEMPLATE_ID', 'tpl');
    vi.stubEnv('VITE_EMAILJS_PUBLIC_KEY', 'pub');
    emailjs.send.mockResolvedValue({ status: 200 });
    const user = userEvent.setup();
    render(<Contact />);

    await fillAndSubmit(user);

    expect(emailjs.send).toHaveBeenCalledWith('svc', 'tpl', expect.objectContaining({ from_name: 'Ada' }), 'pub');
    expect(await screen.findByRole('status')).toBeInTheDocument();
  });

  it('"Relaunch from Earth" scrolls back to home', async () => {
    const user = userEvent.setup();
    render(<Contact />);
    await user.click(screen.getByRole('button', { name: /Relaunch from Earth/ }));
    expect(scrollToSection).toHaveBeenCalledWith('home');
  });

  it('validates required fields and the email format', () => {
    const ok = { name: 'A', email: 'a@b.co', subject: 'S', message: 'M' };
    expect(validate(ok)).toBeNull();
    expect(validate({ ...ok, subject: '  ' })).toMatch(/required/);
    expect(validate({ ...ok, email: 'nope' })).toMatch(/valid email/);
  });

  it('builds an encoded mailto link', () => {
    const link = buildMailto({ name: 'A', email: 'a@b.co', subject: 'Hi & bye', message: 'x' });
    expect(link).toMatch(/^mailto:/);
    expect(link).toContain(encodeURIComponent('Portfolio Contact: Hi & bye'));
  });
});
