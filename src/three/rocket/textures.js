import { CanvasTexture, SRGBColorSpace } from 'three';

/**
 * Small textures drawn on a canvas at runtime (no image files): the
 * mission band with the AK-01 callsign, and the soft engine glow that
 * stands in for a bloom pass (a postprocessing bloom would push the 3D
 * chunk past its 250 KB budget for one effect).
 */

const make = (w, h, draw) => {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  draw(ctx, w, h);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

/**
 * Band texture: u = 0 faces the camera (CylinderGeometry starts at +z), so
 * the callsign is centred on u = 0 (drawn at both edges so it wraps) and
 * repeated on the back.
 */
export const bandTexture = () =>
  make(1024, 64, (ctx, w, h) => {
    ctx.fillStyle = '#1a5fb0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e6edf7';
    ctx.font = '600 34px "JetBrains Mono Variable", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const x of [0, w / 2, w]) ctx.fillText('A K - 0 1', x, h / 2 + 2);
  });

export const glowTexture = () =>
  make(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
