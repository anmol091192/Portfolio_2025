import { describe, expect, it } from 'vitest';
import { stopRange } from '../../journey/ranges';
import { blackHoleUniforms, endingWeights, pullAnchor, singularityUniforms } from './blackHole';
import { anchorAt, contentBoxes, intersects, rocketKeyframes, rocketScreenBox } from './placement';

const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 390, height: 844 };
const at = (id, sp) => {
  const [a, b] = stopRange(id);
  return a + (b - a) * sp;
};
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);

describe('blackHoleUniforms', () => {
  it('grows the radius monotonically with progress', () => {
    for (const vp of [DESKTOP, MOBILE]) {
      const radii = steps(50).map((sp) => blackHoleUniforms(sp, vp).radius);
      radii.slice(1).forEach((r, i) => expect(r).toBeGreaterThan(radii[i]));
    }
  });

  it('swells until the disk fills the frame at the hand-over', () => {
    const { radius } = blackHoleUniforms(1, DESKTOP);
    expect(radius).toBeGreaterThan(blackHoleUniforms(0, DESKTOP).radius * 5);
    expect(radius * 2).toBeGreaterThan(DESKTOP.height);
  });

  it('sits left-centre on desktop and at the top on mobile (GL pixels)', () => {
    const [dx, dy] = blackHoleUniforms(0.5, DESKTOP).center;
    expect(dx / DESKTOP.width).toBeCloseTo(0.26);
    expect(dy / DESKTOP.height).toBeCloseTo(0.53); // 0.47 from the top
    const [mx, my] = blackHoleUniforms(0.5, MOBILE).center;
    expect(mx / MOBILE.width).toBeCloseTo(0.5);
    expect(my / MOBILE.height).toBeGreaterThan(0.75); // near the top
  });

  it('renders at half resolution with less detail on the low tier only', () => {
    expect(blackHoleUniforms(0.5, DESKTOP, 'low')).toMatchObject({ scale: 0.5, detail: 0 });
    expect(blackHoleUniforms(0.5, DESKTOP, 'medium')).toMatchObject({ scale: 1, detail: 1 });
    expect(blackHoleUniforms(0.5, DESKTOP, 'high')).toMatchObject({ scale: 1, detail: 1 });
    expect(singularityUniforms(DESKTOP, 'low').scale).toBe(0.5);
  });

  it('treats bad input as the start of the stop', () => {
    expect(blackHoleUniforms(NaN, DESKTOP)).toEqual(blackHoleUniforms(0, DESKTOP));
    expect(blackHoleUniforms(-1, DESKTOP)).toEqual(blackHoleUniforms(0, DESKTOP));
  });
});

describe('endingWeights', () => {
  it('is empty through the JWST stops, then fades the black hole in over Live Apps', () => {
    expect(endingWeights(at('projects', 0.9))).toEqual({ blackHole: 0, singularity: 0 });
    expect(endingWeights(at('apps', 0.5)).blackHole).toBe(0);
    expect(endingWeights(at('apps', 0.9)).blackHole).toBeGreaterThan(0);
    expect(endingWeights(at('certificates', 0.5))).toEqual({ blackHole: 1, singularity: 0 });
  });

  it('hands over to the Singularity by the end of Certificates', () => {
    expect(endingWeights(at('certificates', 0.95)).singularity).toBeGreaterThan(0);
    expect(endingWeights(at('contact', 0.01))).toEqual({ blackHole: 0, singularity: 1 });
    expect(endingWeights(1)).toEqual({ blackHole: 0, singularity: 1 });
  });
});

describe('pullAnchor', () => {
  const frames = rocketKeyframes();
  const pulled = (p) => pullAnchor(anchorAt(p, frames), p);

  it('leaves the rocket alone before the ending', () => {
    const p = at('apps', 0.5);
    expect(pulled(p)).toMatchObject({ ...anchorAt(p, frames), stretch: 1, dim: 0 });
  });

  it('pulls, stretches and dims through the black hole, then shrinks into the light', () => {
    const early = pulled(at('certificates', 0.1));
    const late = pulled(at('certificates', 0.9));
    expect(late.stretch).toBeGreaterThan(early.stretch);
    expect(late.dim).toBeGreaterThan(early.dim);
    expect(pulled(at('contact', 0.9)).h).toBeLessThan(pulled(at('contact', 0.1)).h);
  });

  it('is continuous across the black hole -> Singularity boundary', () => {
    const [, b] = stopRange('certificates');
    const before = pulled(b - 1e-6);
    const after = pulled(b + 1e-6);
    for (const k of ['x', 'y', 'h', 'stretch', 'dim']) expect(after[k]).toBeCloseTo(before[k], 3);
  });

  it('never moves the rocket under the text panel at desktop sizes', () => {
    for (const vp of [DESKTOP, { width: 1024, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
      for (const id of ['certificates', 'contact']) {
        const panel = contentBoxes(id, vp).find((b) => b.name === 'panel');
        for (const sp of steps(20).filter((s) => s >= 0.25 && s <= 0.75)) {
          const a = pulled(at(id, sp));
          const box = rocketScreenBox({ ...a, h: a.h * a.stretch }, vp);
          expect(intersects(box, panel), `${id} ${sp} at ${vp.width}x${vp.height}`).toBe(false);
        }
      }
    }
  });
});
