import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import { StaticJourney } from '../hooks/useJourneyProgress';
import EarthScene from './EarthScene';
import SceneDirector from './SceneDirector';

const find = (r, name) => r.scene.findAll((n) => n.instance?.name === name);
const desktop = { width: 1280, height: 800 };

describe('EarthScene', () => {
  it('builds the tower from one InstancedMesh, plus sky, ground, smoke and flash', async () => {
    const r = await ReactThreeTestRenderer.create(
      <StaticJourney p={0}>
        <EarthScene />
      </StaticJourney>,
      desktop
    );
    const tower = find(r, 'tower');
    expect(tower).toHaveLength(1);
    expect(tower[0].instance.isInstancedMesh).toBe(true);
    expect(tower[0].instance.count).toBe(12);
    for (const part of ['sky', 'ground', 'service-arm', 'smoke', 'ignition-flash', 'speed-streaks', 'pad-hardstand', 'pad-mount', 'pad-table']) {
      expect(find(r, part), part).toHaveLength(1);
    }
  });

  it('builds the launch pad inside the ground, so it falls away with it at lift-off', async () => {
    const r = await ReactThreeTestRenderer.create(
      <StaticJourney p={0}>
        <EarthScene />
      </StaticJourney>,
      desktop
    );
    const ground = find(r, 'ground')[0].instance;
    for (const part of ['pad-hardstand', 'launch-pad', 'pad-clamp-0', 'pad-clamp-1']) {
      let n = find(r, part)[0].instance;
      while (n && n !== ground) n = n.parent;
      expect(n, part).toBe(ground);
    }
  });

  it('swings the arm and drops the ground once lifted off', async () => {
    const r = await ReactThreeTestRenderer.create(
      <StaticJourney p={0.24}>
        <EarthScene />
      </StaticJourney>,
      desktop
    );
    await r.advanceFrames(1, 16);
    expect(find(r, 'service-arm')[0].instance.rotation.z).toBeGreaterThan(1);
    expect(find(r, 'ground')[0].instance.position.y).toBeLessThan(0);
  });

  it('is desktop only', async () => {
    const r = await ReactThreeTestRenderer.create(
      <StaticJourney p={0}>
        <EarthScene />
      </StaticJourney>,
      { width: 390, height: 844 }
    );
    expect(find(r, 'earth')).toHaveLength(0);
  });
});

describe('SceneDirector', () => {
  it('mounts the Earth scene (tower, smoke) at home and unmounts it once home is passed', async () => {
    const atPad = await ReactThreeTestRenderer.create(
      <StaticJourney p={0.05}>
        <SceneDirector />
      </StaticJourney>,
      desktop
    );
    expect(find(atPad, 'tower')).toHaveLength(1);
    const past = await ReactThreeTestRenderer.create(
      <StaticJourney p={0.45}>
        <SceneDirector />
      </StaticJourney>,
      desktop
    );
    expect(find(past, 'tower')).toHaveLength(0);
    expect(find(past, 'smoke')).toHaveLength(0);
  });
});
