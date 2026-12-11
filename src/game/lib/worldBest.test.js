import { describe, expect, it, vi } from 'vitest';
import { fetchWorldBest, submitRun } from './worldBest';

const ok = (body) => vi.fn(async () => ({ ok: true, json: async () => body }));

describe('world best (client)', () => {
  it('reads the best from the endpoint', async () => {
    const f = ok({ best: { score: 5000, won: true, at: '2026-12-01' } });
    expect(await fetchWorldBest({ fetch: f })).toEqual({ score: 5000, won: true, at: '2026-12-01' });
    expect(f).toHaveBeenCalledWith('/api/highscore', expect.objectContaining({ signal: expect.anything() }));
  });

  it('gives null when there is no best, the reply is junk, or the network fails', async () => {
    expect(await fetchWorldBest({ fetch: ok({ best: null }) })).toBeNull();
    expect(await fetchWorldBest({ fetch: ok({ best: { score: 'lots' } }) })).toBeNull();
    expect(await fetchWorldBest({ fetch: vi.fn(async () => ({ ok: false, json: async () => ({}) })) })).toBeNull();
    expect(await fetchWorldBest({ fetch: vi.fn(async () => { throw new Error('offline'); }) })).toBeNull();
    expect(await fetchWorldBest({ fetch: undefined })).toBeNull();
  });

  it('gives up after the timeout', async () => {
    const hang = vi.fn((_, { signal }) => new Promise((_r, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))));
    expect(await fetchWorldBest({ fetch: hang, timeout: 10 })).toBeNull();
  });

  it('posts a run and reports whether it set the record', async () => {
    const f = ok({ best: { score: 7000, won: true, at: '2026-12-12' }, record: true });
    const result = await submitRun({ score: 7000, time: 170, won: true }, { fetch: f });
    expect(result).toEqual({ best: { score: 7000, won: true, at: '2026-12-12' }, record: true });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('/api/highscore');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ score: 7000, time: 170, won: true });
  });

  it('does not post a run with no score, and fails quietly', async () => {
    const f = ok({});
    expect(await submitRun({ score: 0, time: 3, won: false }, { fetch: f })).toBeNull();
    expect(f).not.toHaveBeenCalled();
    expect(await submitRun({ score: 10, time: 3, won: false }, { fetch: vi.fn(async () => { throw new Error('x'); }) })).toBeNull();
  });
});
