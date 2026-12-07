import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { StaticJourney } from '../hooks/useJourneyProgress';
import JwstBackdrop from './JwstBackdrop';

// Two JWST stops after Earth, so p in the first JWST stop needs a, b.
const STOPS = [
  { id: 'home', scene: 'earth', weight: 1 },
  { id: 'a', scene: 'jwst', weight: 1 },
  { id: 'b', scene: 'jwst', weight: 1 },
  { id: 'c', scene: 'jwst', weight: 1 },
  { id: 'd', scene: 'jwst', weight: 1 },
];
const readImage = (id) => `/img/${id}.webp`;

const fakeLoader = () => {
  const textures = [];
  const load = vi.fn((src, onLoad) => {
    const tex = {
      src,
      image: { width: 1600, height: 1000 },
      repeat: { set: vi.fn() },
      offset: { set: vi.fn() },
      dispose: vi.fn(),
      isTexture: true,
    };
    textures.push(tex);
    onLoad(tex);
    return tex;
  });
  return { load, textures };
};

describe('JwstBackdrop', () => {
  it('loads the previous, current and next photos only', async () => {
    const { load } = fakeLoader();
    // p = 0.5 is the middle of stop b (range [0.4, 0.6))
    await ReactThreeTestRenderer.create(
      <StaticJourney p={0.5}>
        <JwstBackdrop journeyStops={STOPS} readImage={readImage} loadTexture={load} />
      </StaticJourney>
    ).then((r) => r.advanceFrames(1, 16));
    expect(load.mock.calls.map((c) => c[0]).sort()).toEqual(['/img/a.webp', '/img/b.webp', '/img/c.webp']);
  });

  it('disposes every texture it loaded on unmount', async () => {
    const { load, textures } = fakeLoader();
    const r = await ReactThreeTestRenderer.create(
      <StaticJourney p={0.5}>
        <JwstBackdrop journeyStops={STOPS} readImage={readImage} loadTexture={load} />
      </StaticJourney>
    );
    await r.advanceFrames(1, 16);
    expect(textures.length).toBeGreaterThan(0);
    await r.unmount();
    for (const tex of textures) expect(tex.dispose).toHaveBeenCalled();
  });
});
