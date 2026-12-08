import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import content from '../../data/portfolioContent.json';
import Certificates, { orderCertificates } from './Certificates';

describe('Certificates', () => {
  it('puts the featured specialization first and highlights it', () => {
    const { container } = render(<Certificates />);
    const cards = container.querySelectorAll('#certificates li.card');
    expect(cards).toHaveLength(content.certificates.certifications.length);
    expect(cards[0]).toHaveAttribute('data-featured');
    expect(cards[0]).toHaveTextContent('Applied Generative AI Specialization');
  });

  it('keeps a PDF view action for every certificate with a PDF', () => {
    render(<Certificates />);
    for (const cert of content.certificates.certifications) {
      const link = screen.getByRole('link', { name: `View PDF: ${cert.name}` });
      expect(link).toHaveAttribute('href', cert.certificatePdf);
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  // The black hole is modelled on a real one (TON 618), but nobody has
  // photographed it: the caption must say so, and point to a source.
  it('names the real black hole it is modelled on, says it is a rendering, and links a source', () => {
    render(<Certificates />);
    const { sceneCaption } = content.certificates;
    const caption = screen.getByRole('complementary', { name: sceneCaption.eyebrow });
    expect(within(caption).getByText('TON 618')).toBeInTheDocument();
    expect(caption).toHaveTextContent(/rendering/i);
    expect(caption).toHaveTextContent(/40–66 billion/);
    const source = within(caption).getByRole('link', { name: new RegExp(sceneCaption.source.label) });
    expect(source).toHaveAttribute('href', sceneCaption.source.url);
    expect(source).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('orders featured certificates first without mutating the input', () => {
    const input = [{ name: 'a' }, { name: 'b', featured: true }];
    expect(orderCertificates(input).map((c) => c.name)).toEqual(['b', 'a']);
    expect(input[0].name).toBe('a');
  });
});
