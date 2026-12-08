import { describe, expect, it } from 'vitest';
import { JOURNEY, ROCKET_MAX_H } from '../../journey/config';
import {
  anchorAt,
  contentBoxes,
  idleMotion,
  IGNITION_AT,
  LIFTOFF_AT,
  intersects,
  transitionBoxes,
  lerpAngle,
  rocketKeyframes,
  rocketScreenBox,
  screenToWorld,
  worldToScreen,
} from './placement';
import { stopRange } from '../../journey/ranges';

describe('screen <-> world', () => {
  it('round-trips within 1px for a fixed camera', () => {
    const vw = 1440;
    const vh = 900;
    for (const pt of [
      { x: 0, y: 0 },
      { x: 0.18, y: 0.42 },
      { x: 0.74, y: 0.62 },
      { x: 1, y: 1 },
    ]) {
      const back = worldToScreen(screenToWorld(pt, vw / vh, 50, 10), vw / vh, 50, 10);
      expect(Math.abs(back.x - pt.x) * vw).toBeLessThan(1);
      expect(Math.abs(back.y - pt.y) * vh).toBeLessThan(1);
    }
  });

  it('puts the screen centre on the camera axis', () => {
    expect(screenToWorld({ x: 0.5, y: 0.5 }, 1.6, 50, 10)).toEqual({ wx: 0, wy: 0 });
  });
});

describe('lerpAngle', () => {
  it('interpolates the short way round', () => {
    expect(lerpAngle(170, -170, 0.5)).toBeCloseTo(180);
    expect(lerpAngle(-112, 48, 0.5)).toBeCloseTo(-32);
    expect(lerpAngle(10, 30, 0.25)).toBeCloseTo(15);
  });
});

describe('anchorAt', () => {
  const frames = rocketKeyframes();

  it('equals the keyframe anchors exactly at each keyframe', () => {
    for (const f of frames) {
      const a = anchorAt(f.p, frames);
      expect({ x: a.x, y: a.y, h: a.h }).toEqual({ x: f.anchor.x, y: f.anchor.y, h: f.anchor.h });
      expect(a.roll).toBeCloseTo(f.anchor.roll);
    }
  });

  it('holds the first and last anchors outside the keyframes', () => {
    expect(anchorAt(-1, frames).x).toBe(frames[0].anchor.x);
    expect(anchorAt(1, frames).x).toBe(frames[frames.length - 1].anchor.x);
  });

  it('holds on the pad until ignition, lifts off, then has one keyframe per stop', () => {
    expect(frames.map((f) => f.key)).toEqual(['pad', 'pad-hold', 'liftoff', ...JOURNEY.slice(1).map((s) => s.id)]);
    expect(anchorAt(frames[1].p * 0.9, frames).x).toBe(frames[0].anchor.x);
  });
});

/**
 * Plan rule 3, the key regression test: the rocket never covers text and
 * never takes more than 40% of the screen. Checked at every keyframe, and
 * densely between keyframes from lift-off on, against the text actually on
 * screen at that moment (both sections, each slid by the scroll). While
 * moving, glass caption cards may slide across the rocket (they are drawn
 * above the canvas and stay readable); text on the bare scrim may not. Pad ->
 * lift-off is the take-off itself, scrubbed by Phase 5's timeline, and is
 * checked at its ends.
 */
describe('the rocket never covers text', () => {
  const VIEWPORTS = [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
    { width: 1920, height: 1080 },
  ];
  const frames = rocketKeyframes();

  for (const vp of VIEWPORTS) {
    it(`at ${vp.width}x${vp.height}`, () => {
      const problems = [];
      const check = (anchor, texts, label, moving = false) => {
        const box = rocketScreenBox(anchor, vp);
        const area = ((box.right - box.left) * (box.bottom - box.top)) / (vp.width * vp.height);
        if (area > 0.4) problems.push(`${label}: ${Math.round(area * 100)}% of the screen`);
        if (box.left < 0 || box.right > vp.width || box.top < 0 || box.bottom > vp.height) {
          problems.push(`${label}: off screen`);
        }
        for (const text of texts) {
          if (moving && text.glass) continue;
          if (intersects(box, text)) problems.push(`${label}: overlaps ${text.key || ''} ${text.name}`);
        }
      };
      frames.forEach((f) => check(f.anchor, contentBoxes(f.key, vp), f.key));
      for (let i = frames.findIndex((f) => f.key === 'liftoff') + 1; i < frames.length; i += 1) {
        const a = frames[i - 1];
        const b = frames[i];
        for (let s = 1; s < 40; s += 1) {
          const lin = s / 40;
          const p = a.p + (b.p - a.p) * lin;
          check(anchorAt(p, frames), transitionBoxes(a.key, b.key, lin, vp), `${a.key}->${b.key} @${lin}`, true);
        }
      }
      expect(problems).toEqual([]);
    });
  }

  it('keeps every anchor within the size caps', () => {
    for (const stop of JOURNEY) {
      expect(stop.rocket.h).toBeLessThanOrEqual(ROCKET_MAX_H.desktop);
      if (stop.mobile) expect(stop.mobile.h).toBeLessThanOrEqual(ROCKET_MAX_H.mobile);
    }
  });
});

describe('transitionBoxes', () => {
  const vp = { width: 1000, height: 800 };
  it('is all of a at the start and all of b at the end', () => {
    expect(transitionBoxes('about', 'experience', 0, vp).every((b) => b.key === 'about')).toBe(true);
    expect(transitionBoxes('about', 'experience', 1, vp).every((b) => b.key === 'experience')).toBe(true);
  });
  it('splits the screen at lin', () => {
    const boxes = transitionBoxes('about', 'experience', 0.25, vp);
    const aPanel = boxes.find((b) => b.key === 'about' && b.name === 'panel');
    const bPanel = boxes.find((b) => b.key === 'experience' && b.name === 'panel');
    expect(aPanel.top).toBe(200);
    expect(bPanel.bottom).toBe(200);
    // b's caption sits at the bottom of b's section, so it enters first.
    expect(boxes.find((b) => b.key === 'experience' && b.name === 'caption').bottom).toBe(96);
  });
});

describe('idleMotion', () => {
  const [a, b] = stopRange('home');
  const home = (sp) => a + (b - a) * sp;

  it('is 0 on the pad until ignition: the rocket stands still, no bob, sway or tilt', () => {
    for (const sp of [0, 0.02, IGNITION_AT]) expect(idleMotion(home(sp))).toBe(0);
  });

  it('eases in during the climb and is full from lift-off on', () => {
    const mid = idleMotion(home(0.3));
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(idleMotion(home(LIFTOFF_AT))).toBe(1);
    expect(idleMotion(0.5)).toBe(1);
  });
});
