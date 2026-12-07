import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import NowPassingCard from './NowPassingCard';
import { stepIndex } from '../../journey/gallery';

const images = [
  { id: 'a', title: 'Alpha', caption: 'First.', credit: 'NASA', sourceUrl: 'https://example.org/a' },
  { id: 'b', title: 'Beta', caption: 'Second.', credit: 'ESA/Webb', sourceUrl: 'https://example.org/b' },
];

function Harness({ start = 0 }) {
  const [i, setI] = useState(start);
  return (
    <NowPassingCard
      images={images}
      index={i}
      onPrev={() => setI((x) => stepIndex(x, -1, images.length))}
      onNext={() => setI((x) => stepIndex(x, 1, images.length))}
    />
  );
}

describe('NowPassingCard', () => {
  it('numbers the image and always shows the credit', () => {
    render(<Harness start={1} />);
    expect(screen.getByText('JWST 02 / 02')).toBeInTheDocument();
    expect(screen.getByText('Credit: ESA/Webb')).toBeInTheDocument();
  });

  it('links the title to the source page safely', () => {
    render(<Harness />);
    const link = screen.getByRole('link', { name: 'Alpha' });
    expect(link).toHaveAttribute('href', 'https://example.org/a');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('steps with ‹ › and wraps around', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByRole('link', { name: 'Beta' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByRole('link', { name: 'Alpha' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Previous image' }));
    expect(screen.getByRole('link', { name: 'Beta' })).toBeInTheDocument();
  });
});
