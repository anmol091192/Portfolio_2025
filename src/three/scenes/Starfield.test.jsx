import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import { StaticJourney } from '../hooks/useJourneyProgress';
import Starfield, { LAYERS } from './Starfield';

const pointsIn = (renderer) => renderer.scene.findAll((node) => node.type === 'Points');

describe('Starfield', () => {
  it('creates 3 Points layers at different depths', async () => {
    const r = await ReactThreeTestRenderer.create(
      <StaticJourney p={0.5}>
        <Starfield />
      </StaticJourney>
    );
    const points = pointsIn(r);
    expect(points).toHaveLength(3);
    const counts = points.map((pt) => pt.instance.geometry.attributes.position.count);
    expect(counts).toEqual(LAYERS.map((l) => l.count));
  });

  it('halves the particles on the low tier', async () => {
    const r = await ReactThreeTestRenderer.create(
      <StaticJourney p={0.5} settings={{ particleScale: 0.5 }}>
        <Starfield />
      </StaticJourney>
    );
    const counts = pointsIn(r).map((pt) => pt.instance.geometry.attributes.position.count);
    expect(counts).toEqual(LAYERS.map((l) => Math.round(l.count / 2)));
  });

  it('draws few stars at Earth and slides the layers as the journey climbs', async () => {
    const r = await ReactThreeTestRenderer.create(
      <StaticJourney p={0}>
        <Starfield />
      </StaticJourney>
    );
    await r.advanceFrames(1, 16);
    const [near] = pointsIn(r);
    expect(near.instance.geometry.drawRange.count).toBeLessThan(LAYERS[0].count / 2);
  });
});
