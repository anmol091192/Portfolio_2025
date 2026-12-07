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

  it('says the black hole is rendered, not a JWST image', () => {
    render(<Certificates />);
    const caption = screen.getByRole('complementary', { name: /not a JWST image/i });
    expect(within(caption).getByText('Rendered live — not a JWST image')).toBeInTheDocument();
  });

  it('orders featured certificates first without mutating the input', () => {
    const input = [{ name: 'a' }, { name: 'b', featured: true }];
    expect(orderCertificates(input).map((c) => c.name)).toEqual(['b', 'a']);
    expect(input[0].name).toBe('a');
  });
});
