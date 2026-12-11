import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import NowPassingCard from './NowPassingCard';
import { stepIndex } from '../../journey/gallery';

const images = [
  { id: 'a', title: 'Alpha', caption: 'First.', credit: 'NASA', sourceUrl: 'https://example.org/a', telescope: 'roman' },
  { id: 'b', title: 'Beta', caption: 'Second.', credit: 'ESA/Webb', sourceUrl: 'https://example.org/b', telescope: 'webb' },
  { id: 'c', title: 'Gamma', caption: 'Third.', credit: 'X', sourceUrl: 'https://example.org/c' },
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
    expect(screen.getByText('02 / 03')).toBeInTheDocument();
    expect(screen.getByText('Credit: ESA/Webb')).toBeInTheDocument();
  });

  it('names the telescope that took the image, with its full name on hover', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByText('Roman · Near-infrared')).toHaveAttribute('title', 'Nancy Grace Roman Space Telescope');
    await user.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByText('Webb · Infrared')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.queryByText(/ · (Infrared|Near-infrared|Visible light)$/)).toBeNull();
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
    await user.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByRole('link', { name: 'Alpha' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Previous image' }));
    expect(screen.getByRole('link', { name: 'Gamma' })).toBeInTheDocument();
  });
});
