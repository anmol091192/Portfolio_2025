import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Experience from './Experience';

describe('Experience', () => {
  // The resume's Education section, word for word.
  it('lists education from the resume: the M.S. and the Purdue specialization', () => {
    render(<Experience />);
    expect(screen.getByRole('heading', { level: 3, name: 'Education' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Education' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('M.S., Computer Science');
    expect(items[0]).toHaveTextContent('Texas A&M University – Kingsville');
    expect(items[0]).toHaveTextContent('Aug 2016 – May 2018');
    expect(items[0]).toHaveTextContent('GPA: 3.9');
    expect(items[1]).toHaveTextContent('Applied Generative AI Specialization');
    expect(items[1]).toHaveTextContent('Purdue University');
    expect(items[1]).toHaveTextContent('May 2025 – Aug 2025');
  });
});
