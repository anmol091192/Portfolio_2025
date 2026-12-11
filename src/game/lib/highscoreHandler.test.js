import { describe, expect, it } from 'vitest';
import { handleHighscore, memoryStore } from './highscoreHandler';

const NOW = new Date('2026-12-12T10:00:00Z');
const post = (body) => new Request('http://x/api/highscore', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
const get = () => new Request('http://x/api/highscore');

describe('high score endpoint', () => {
  it('starts empty', async () => {
    const res = await handleHighscore(get(), memoryStore(), NOW);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ best: null });
    expect(res.headers.get('cache-control')).toMatch(/no-store/);
  });

  it('keeps the highest valid score', async () => {
    const store = memoryStore();
    let res = await handleHighscore(post({ score: 900, time: 40, won: false }), store, NOW);
    expect(await res.json()).toEqual({ best: { score: 900, won: false, at: '2026-12-12' }, record: true });
    res = await handleHighscore(post({ score: 500, time: 40, won: false }), store, NOW);
    expect(await res.json()).toEqual({ best: { score: 900, won: false, at: '2026-12-12' }, record: false });
    res = await handleHighscore(get(), store, NOW);
    expect((await res.json()).best.score).toBe(900);
  });

  it('refuses made-up or broken runs', async () => {
    const store = memoryStore();
    for (const body of ['{nope', { score: 1e9, time: 100, won: true }, { score: 5000, time: 2, won: false }, { score: -3, time: 10 }]) {
      const res = await handleHighscore(post(body), store, NOW);
      expect(res.status).toBe(400);
    }
    expect(await store.get()).toBeNull();
  });

  it('refuses other methods and oversized bodies', async () => {
    expect((await handleHighscore(new Request('http://x', { method: 'DELETE' }), memoryStore(), NOW)).status).toBe(405);
    const big = post('x'.repeat(5000));
    expect((await handleHighscore(big, memoryStore(), NOW)).status).toBe(413);
  });

  it('answers 503 when the store fails, without throwing', async () => {
    const broken = { get: async () => { throw new Error('down'); }, set: async () => { throw new Error('down'); } };
    expect((await handleHighscore(get(), broken, NOW)).status).toBe(503);
  });
});
