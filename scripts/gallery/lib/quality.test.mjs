// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LAYOUTS, cropBox, desktopSize, desktopWindow, fitReport, focalInCrop, mobileSize, qualityReasons } from './quality.mjs';

describe('variant sizes', () => {
  it('fits the desktop variant inside the 2048px texture budget, never enlarging', () => {
    expect(desktopSize(6000, 3731)).toEqual({ width: 2048, height: 1274 });
    expect(desktopSize(4198, 4338)).toEqual({ width: 1982, height: 2048 });
    expect(desktopSize(1600, 900)).toEqual({ width: 1600, height: 900 });
  });

  it('crops the mobile variant to 9:16 portrait, at most 1080 wide', () => {
    expect(mobileSize(6000, 3731)).toEqual({ width: 1080, height: 1920 });
    // A short source can't fill 1920 tall: the crop is its full height.
    expect(mobileSize(2000, 1244)).toEqual({ width: 700, height: 1244 });
    // Already narrower than 9:16: no crop, just the 1080 cap.
    expect(mobileSize(1000, 2000)).toEqual({ width: 1000, height: 2000 });
  });

  it('centres the portrait crop on the focal point and keeps it inside the image', () => {
    expect(cropBox(4000, 2000, { x: 0.5, y: 0.5 })).toEqual({ left: 1438, top: 0, width: 1125, height: 2000 });
    expect(cropBox(4000, 2000, { x: 0, y: 0.5 }).left).toBe(0);
    expect(cropBox(4000, 2000, { x: 1, y: 0.5 }).left).toBe(4000 - 1125);
    expect(cropBox(1000, 2000, { x: 0.3, y: 0.5 })).toEqual({ left: 0, top: 0, width: 1000, height: 2000 });
  });

  it('moves the focal point into the crop’s coordinates', () => {
    expect(focalInCrop(4000, 2000, { x: 0.5, y: 0.3 })).toEqual({ x: 0.5, y: 0.3 });
    // Near the edge the crop is clamped, so the focal point sits off-centre in it.
    expect(focalInCrop(4000, 2000, { x: 0.05, y: 0.5 })).toEqual({ x: 0.18, y: 0.5 });
    expect(focalInCrop(1000, 2000, { x: 0.3, y: 0.5 })).toEqual({ x: 0.3, y: 0.5 });
  });
});

describe('desktopWindow', () => {
  it('is the left 40% of the 16:9 desktop crop: the side the rocket flies on, not under the text', () => {
    // Square image: the crop is a full-width band around the focal point.
    expect(desktopWindow(256, 256, { x: 0.5, y: 0.5 })).toEqual({ left: 0, top: 56, width: 102, height: 144 });
    // Wide image: the crop slides sideways to keep the focal point in view.
    expect(desktopWindow(400, 100, { x: 0.9, y: 0.5 })).toEqual({ left: 222, top: 0, width: 71, height: 100 });
    expect(desktopWindow(400, 100, { x: 0, y: 0.5 }).left).toBe(0);
  });
});

describe('fitReport', () => {
  const byId = (report) => Object.fromEntries(report.map((r) => [r.id, r]));

  it('measures every layout against the variant it actually loads', () => {
    expect(LAYOUTS.map((l) => l.id)).toEqual(['desktop', 'ultrawide', 'tablet', 'phone', 'phone-3d']);
    const r = byId(fitReport(6000, 3731));
    expect(r.desktop.upscale).toBe(0.94); // 2048×1274 covering 1920×1080
    expect(r.phone.upscale).toBe(0.88); // the 1080×1920 crop covering 780×1688
    expect(r['phone-3d'].upscale).toBe(1.16); // the 3D path uses the desktop texture
    expect(Object.values(r).every((x) => x.ok)).toBe(true);
  });

  it('passes a square Hubble-style image that the old aspect rule rejected', () => {
    expect(qualityReasons(4198, 4338)).toEqual([]);
  });

  it.each([
    ['too small', 1600, 1000, /soft on desktop/],
    ['a very wide panorama', 34188, 11215, /soft on phone \(3D\)/],
    ['a tall portrait', 2000, 3000, /soft on desktop/],
  ])('rejects %s', (_, w, h, reason) => {
    expect(qualityReasons(w, h).join('\n')).toMatch(reason);
  });

  it('explains each failure with the upscale and the limit', () => {
    expect(qualityReasons(1600, 1000)[0]).toBe('soft on desktop 1920×1080: 1.20× upscale (limit 1.15×)');
  });
});
