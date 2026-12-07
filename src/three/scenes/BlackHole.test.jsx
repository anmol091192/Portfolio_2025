import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import { stopRange } from '../../journey/ranges';
import { StaticJourney } from '../hooks/useJourneyProgress';
import BlackHole from './BlackHole';
import Singularity from './Singularity';
import SceneDirector from './SceneDirector';

const find = (r, name) => r.scene.findAll((n) => n.instance?.name === name);
const desktop = { width: 1280, height: 800 };
const at = (id, sp) => {
  const [a, b] = stopRange(id);
  return a + (b - a) * sp;
};
const mount = (p, children, flags) =>
  ReactThreeTestRenderer.create(
    <StaticJourney p={p} flags={{ freeze: true, debug: false, tier: 'medium', ...flags }}>
      {children}
    </StaticJourney>,
    desktop
  );

describe('BlackHole', () => {
  it('draws a full-screen shader with the uniforms for the current progress', async () => {
    const r = await mount(at('certificates', 0.5), <BlackHole />);
    await r.advanceFrames(1, 16);
    const plane = find(r, 'black-hole')[0].instance;
    expect(plane.visible).toBe(true);
    const u = plane.material.uniforms;
    expect(u.uOpacity.value).toBe(1);
    expect(u.uResolution.value).toEqual([1280, 800]);
    expect(u.uCenter.value[0]).toBeCloseTo(0.26 * 1280);
    expect(u.uRadius.value).toBeGreaterThan(100);
  });

  it('is skipped while its opacity is zero (early in Live Apps)', async () => {
    const r = await mount(at('apps', 0.3), <BlackHole />);
    await r.advanceFrames(1, 16);
    expect(find(r, 'black-hole')[0].instance.visible).toBe(false);
  });

  it('shows a half-resolution render target on the low tier', async () => {
    // The mock GL cannot bind render targets, so no frame is stepped here;
    // the e2e low-tier fps sample draws it for real.
    const r = await mount(at('certificates', 0.5), <BlackHole />, { tier: 'low' });
    const plane = find(r, 'black-hole')[0].instance;
    expect(plane.material.isShaderMaterial).toBeFalsy();
    expect(plane.material.map).toBeTruthy();
  });
});

describe('Singularity', () => {
  it('takes over at the end of Certificates and fills Contact', async () => {
    const r = await mount(at('contact', 0.5), <Singularity />);
    await r.advanceFrames(1, 16);
    const plane = find(r, 'singularity')[0].instance;
    expect(plane.visible).toBe(true);
    expect(plane.material.uniforms.uOpacity.value).toBe(1);
  });
});

describe('SceneDirector ending', () => {
  it('mounts the black hole near Certificates and both ending layers at the hand-over', async () => {
    const apps = await mount(at('apps', 0.5), <SceneDirector />);
    expect(find(apps, 'black-hole')).toHaveLength(1);
    expect(find(apps, 'singularity')).toHaveLength(0);
    const cert = await mount(at('certificates', 0.5), <SceneDirector />);
    expect(find(cert, 'black-hole')).toHaveLength(1);
    expect(find(cert, 'singularity')).toHaveLength(1);
    const early = await mount(at('about', 0.5), <SceneDirector />);
    expect(find(early, 'black-hole')).toHaveLength(0);
  });
});
