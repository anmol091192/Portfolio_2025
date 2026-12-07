// @vitest-environment node
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { JOURNEY, ROCKET_MAX_H } from '../journey/config';
import { SECTION_ORDER } from '../hooks/useActiveSection';
import content from './portfolioContent.json';
import gallery from './jwstGallery.json';
import { galleryProblems } from '../../scripts/jwst/lib/validate.mjs';

/**
 * The long-lived guard over the data files. The monthly JWST robot (Phase 7)
 * runs this before opening a PR, so a broken gallery never reaches main.
 */

const PUBLIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public');
const isTodo = (v) => typeof v === 'string' && v.trim().startsWith('TODO');

// Unconfirmed credits are reported, not failed, until Phase 9 makes them hard
// failures (plan, Phase 1). The list is printed once after the suite.
const creditWarnings = [];
afterAll(() => {
  if (creditWarnings.length) {
    console.warn(`Gallery credits still TODO:\n  ${creditWarnings.join('\n  ')}`);
  }
});

describe('journey config', () => {
  it('lists the same stops as SECTION_ORDER, in order', () => {
    expect(JOURNEY.map((s) => s.id)).toEqual(SECTION_ORDER);
  });

  it('keeps every rocket anchor on screen and within the size caps', () => {
    for (const stop of JOURNEY) {
      for (const [key, cap] of [['rocket', ROCKET_MAX_H.desktop], ['mobile', ROCKET_MAX_H.mobile]]) {
        const a = stop[key];
        expect(a, `${stop.id}.${key}`).toBeDefined();
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.x).toBeLessThanOrEqual(1);
        expect(a.y).toBeGreaterThanOrEqual(0);
        expect(a.y).toBeLessThanOrEqual(1);
        expect(a.h, `${stop.id}.${key}.h`).toBeLessThanOrEqual(cap);
        expect(a.h).toBeGreaterThan(0);
      }
    }
  });

  it('gives every JWST stop an image slot', () => {
    for (const stop of JOURNEY.filter((s) => s.scene === 'jwst')) {
      expect(stop.imageSlot, stop.id).toBeTruthy();
    }
  });
});

describe('gallery', () => {
  // The same rules the monthly JWST robot checks itself against.
  it('is valid: unique ids, slots and pins resolve, files exist, credits and https sources', () => {
    expect(galleryProblems(gallery, { exists: (src) => existsSync(path.join(PUBLIC, src)) })).toEqual([]);
  });

  it('defines every imageSlot used by the journey and the content', () => {
    const used = [
      ...JOURNEY.map((s) => s.imageSlot),
      ...Object.values(content).map((section) => section?.imageSlot),
    ].filter(Boolean);
    for (const slot of used) expect(Object.keys(gallery.slots), slot).toContain(slot);
  });

  // Plan budget: textures ≤ 2048px. Every gallery image becomes a WebGL
  // texture, and so does the profile photo (the rocket's porthole).
  it('keeps every texture at or under 2048px', async () => {
    const files = [...gallery.images.flatMap((img) => [img.src, img.srcMobile]), content.personal.profileImage].filter(Boolean);
    for (const src of new Set(files)) {
      const { width, height } = await sharp(path.join(PUBLIC, src)).metadata();
      expect(Math.max(width, height), src).toBeLessThanOrEqual(2048);
    }
  });

  it('flags credits still marked TODO', () => {
    for (const img of gallery.images) if (isTodo(img.credit)) creditWarnings.push(img.id);
  });
});

describe('apps', () => {
  const items = content.apps.items;

  it('gives every app a unique id and an https://*.anmolk.dev url', () => {
    expect(new Set(items.map((a) => a.id)).size).toBe(items.length);
    for (const app of items) expect(app.url, app.id).toMatch(/^https:\/\/[a-z0-9-]+\.anmolk\.dev\/?$/);
  });

  it('has no TODO left in any app field', () => {
    expect(JSON.stringify(items)).not.toMatch(/TODO/);
  });

  it('has a screenshot on disk for every app', () => {
    for (const app of items) expect(existsSync(path.join(PUBLIC, app.screenshot)), app.id).toBe(true);
  });
});
