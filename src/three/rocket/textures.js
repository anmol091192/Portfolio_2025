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

/**
 * Worn hull finish (the flight-hardware look): faint panel seams, grime
 * streaks running down from the seams and soot rising from the engine. The
 * hull lathe maps v = 0 to the engine end and v = 1 to the nose; a canvas
 * texture is flipped, so the canvas's bottom row is the engine end.
 * `seams` are canvas fractions from the nose end (0) to the engine end (1).
 */
export const hullTexture = (seams = []) =>
  make(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(70, 72, 80, 0.35)';
    ctx.lineWidth = 2;
    for (const f of seams) {
      ctx.beginPath();
      ctx.moveTo(0, f * h);
      ctx.lineTo(w, f * h);
      ctx.stroke();
    }
    // Vertical seams a quarter-turn apart, clear of the porthole at u = 0.
    ctx.strokeStyle = 'rgba(70, 72, 80, 0.18)';
    for (const u of [0.125, 0.375, 0.625, 0.875]) {
      ctx.beginPath();
      ctx.moveTo(u * w, 0);
      ctx.lineTo(u * w, h);
      ctx.stroke();
    }

    // Grime streaks: a fixed pseudo-random set, so every load looks the same.
    let seed = 7;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    for (let i = 0; i < 46; i += 1) {
      const x = rnd() * w;
      const top = (seams[Math.floor(rnd() * seams.length)] ?? rnd()) * h;
      const length = (0.08 + rnd() * 0.25) * h;
      const g = ctx.createLinearGradient(0, top, 0, top + length);
      g.addColorStop(0, `rgba(80, 64, 48, ${0.18 + rnd() * 0.2})`);
      g.addColorStop(1, 'rgba(80, 64, 48, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, top, 1 + rnd() * 2.5, length);
    }

    const soot = ctx.createLinearGradient(0, h, 0, h * 0.62);
    soot.addColorStop(0, 'rgba(28, 22, 16, 0.78)');
    soot.addColorStop(0.45, 'rgba(28, 22, 16, 0.28)');
    soot.addColorStop(1, 'rgba(28, 22, 16, 0)');
    ctx.fillStyle = soot;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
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
