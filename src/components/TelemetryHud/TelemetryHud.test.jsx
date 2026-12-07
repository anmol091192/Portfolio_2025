import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TelemetryHud from './TelemetryHud';

describe('TelemetryHud', () => {
  it('is hidden from assistive technology and shows the values it is given', () => {
    const { container } = render(<TelemetryHud t="T+ 00:01" alt="0.1 km" vel="20 km/h" />);
    const hud = container.querySelector('[data-telemetry]');
    expect(hud).toHaveAttribute('aria-hidden', 'true');
    expect(hud).toHaveTextContent('T+ 00:01');
    expect(hud).toHaveTextContent('0.1 km');
    expect(hud).toHaveTextContent('20 km/h');
  });
});
