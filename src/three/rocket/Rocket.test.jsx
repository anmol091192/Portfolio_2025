import ReactThreeTestRenderer from '@react-three/test-renderer';
import { TextureLoader } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { StaticJourney } from '../hooks/useJourneyProgress';
import Rocket from './Rocket';
import RocketRig from './RocketRig';

const named = (r, name) => r.scene.findAll((n) => n.instance?.name === name);

describe('Rocket', () => {
  it('has a hull, nose, band, porthole (rim, photo, glass), 4 fins and an engine', async () => {
    const r = await ReactThreeTestRenderer.create(<Rocket />);
    for (const part of ['hull', 'nose', 'band', 'porthole', 'porthole-rim', 'porthole-photo', 'porthole-glass', 'engine', 'engine-rim']) {
      expect(named(r, part), part).toHaveLength(1);
    }
    expect(named(r, 'fin')).toHaveLength(4);
  });

  it('puts the photo in the porthole, facing the camera', async () => {
    const photo = { isTexture: true, dispose: vi.fn() };
    const r = await ReactThreeTestRenderer.create(<Rocket photo={photo} />);
    const [mesh] = named(r, 'porthole-photo');
    expect(mesh.instance.material.map).toBe(photo);
    // The porthole group sits in front of the hull (+z, toward the camera).
    expect(named(r, 'porthole')[0].instance.position.z).toBeGreaterThan(0.1);
  });

  it('disposes every hand-made geometry on unmount', async () => {
    const r = await ReactThreeTestRenderer.create(<Rocket />);
    const handMade = ['hull', 'nose', 'engine', 'fin'].flatMap((n) => named(r, n)).map((m) => m.instance.geometry);
    const spies = [...new Set(handMade)].map((g) => vi.spyOn(g, 'dispose'));
    await r.unmount();
    spies.forEach((spy) => expect(spy).toHaveBeenCalled());
  });
});

describe('RocketRig', () => {
  it('loads the photo from the profile image path and disposes it on unmount', async () => {
    const texture = { isTexture: true, dispose: vi.fn() };
    const load = vi.fn((src, onLoad) => {
      onLoad(texture);
      return texture;
    });
    const r = await ReactThreeTestRenderer.create(
      <StaticJourney p={0.3}>
        <RocketRig loadTexture={load} />
      </StaticJourney>,
      { width: 1280, height: 800 }
    );
    expect(load).toHaveBeenCalledWith('/assets/images/profile-image.webp', expect.any(Function));
    await r.unmount();
    expect(texture.dispose).toHaveBeenCalled();
  });

  it('loads the photo once with the default loader (no reload loop on re-render)', async () => {
    // Regression: the default loader used to be a new function each render,
    // so every load re-rendered, re-ran the effect and loaded it again,
    // ~35 times a second, even in a hidden tab.
    const texture = { isTexture: true, dispose: vi.fn() };
    const spy = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation((src, onLoad) => {
      onLoad(texture);
      return texture;
    });
    const r = await ReactThreeTestRenderer.create(
      <StaticJourney p={0.3}>
        <RocketRig />
      </StaticJourney>,
      { width: 1280, height: 800 }
    );
    await r.advanceFrames(5, 16);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('draws nothing below the desktop width (the static rocket is used there)', async () => {
    const load = vi.fn();
    const r = await ReactThreeTestRenderer.create(
      <StaticJourney p={0.3}>
        <RocketRig loadTexture={load} />
      </StaticJourney>,
      { width: 390, height: 844 }
    );
    expect(named(r, 'rocket')).toHaveLength(0);
    expect(load).not.toHaveBeenCalled();
  });
});
