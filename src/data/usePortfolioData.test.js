import { afterEach, describe, expect, it, vi } from 'vitest';
import content from './portfolioContent.json';
import {
  getSectionData,
  getPersonalInfo,
  getNavigationData,
  getUIText,
  usePortfolioData,
} from './usePortfolioData';

describe('usePortfolioData getters', () => {
  it('returns the whole content object', () => {
    expect(usePortfolioData()).toBe(content);
  });

  it('returns a section, or an empty object for an unknown one', () => {
    expect(getSectionData('about')).toBe(content.about);
    expect(getSectionData('nope')).toEqual({});
  });

  it('returns personal, navigation and ui blocks', () => {
    expect(getPersonalInfo().name).toBe(content.personal.name);
    expect(getNavigationData()).toBe(content.navigation);
    expect(getUIText()).toBe(content.ui);
  });
});

describe('getCertificateStats', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.resetModules();
    vi.doUnmock('./portfolioContent.json');
  });

  async function statsWith(certifications) {
    vi.resetModules();
    vi.doMock('./portfolioContent.json', () => ({ default: { certificates: { certifications } } }));
    const mod = await import('./usePortfolioData');
    return mod.getCertificateStats();
  }

  it('counts certificates without an expiry date as active', async () => {
    expect(await statsWith([{ expiryDate: null }, {}])).toEqual({ total: 2, active: 2 });
  });

  it('treats a certificate as expired once its expiry date has passed', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T00:00:00Z'));
    const certs = [{ expiryDate: '2026-05-31' }, { expiryDate: '2026-06-02' }, { expiryDate: null }];
    expect(await statsWith(certs)).toEqual({ total: 3, active: 2 });
  });

  it('handles a missing certificates section', async () => {
    vi.resetModules();
    vi.doMock('./portfolioContent.json', () => ({ default: {} }));
    const mod = await import('./usePortfolioData');
    expect(mod.getCertificateStats()).toEqual({ total: 0, active: 0 });
  });
});
