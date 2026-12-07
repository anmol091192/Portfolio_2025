// A spinning black hole, drawn on a full-screen plane (plan Phase 6).
// Units: q is the pixel offset from the centre divided by the shadow's
// radius, so the shadow is the unit disk whatever the screen size.
// Layers, back to front: lensed background stars, the lensed halo (the far
// side of the disk bent over the top and under the bottom), the photon
// ring, the black shadow, then the front accretion disk crossing it.

uniform float uTime;
uniform vec2 uCenter;     // GL pixels, origin bottom left
uniform float uRadius;    // shadow radius, pixels
uniform vec2 uResolution; // CSS pixels
uniform float uPush;      // camera zoom into the background
uniform float uDetail;    // 1: full noise, 0: fewer octaves (low tier)
uniform float uOpacity;
varying vec2 vUv;

const vec3 GOLD = vec3(1.0, 0.812, 0.541);   // #FFCF8A
const vec3 ORANGE = vec3(1.0, 0.541, 0.239); // #FF8A3D
const vec3 CORE = vec3(1.0, 0.98, 0.93);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    if (float(i) >= 3.0 + 2.0 * uDetail) break;
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

float stars(vec2 p) {
  vec2 g = p / 22.0;
  vec2 cell = floor(g);
  vec2 pos = vec2(hash(cell + 7.1), hash(cell + 3.7));
  float on = step(0.88, hash(cell));
  float d = length(fract(g) - pos);
  return on * smoothstep(0.09, 0.0, d) * (0.45 + 0.55 * hash(cell + 1.3));
}

void main() {
  vec2 px = vUv * uResolution;
  vec2 q = (px - uCenter) / uRadius;
  float r = length(q);
  float ang = atan(q.y, q.x);

  // Background: stars pushed outward near the shadow (gravitational
  // lensing), over a faint warm glow like the static scene's.
  vec2 lensed = q * (1.0 + 0.9 / max(r * r, 0.2));
  vec3 col = vec3(0.004, 0.004, 0.016) + vec3(0.07, 0.04, 0.02) * exp(-r * 0.55);
  col += stars(lensed * uRadius / uPush + uCenter) * vec3(0.85, 0.88, 1.0) * smoothstep(1.1, 1.8, r);

  // Lensed halo: brighter over the top and under the bottom.
  float halo = smoothstep(1.0, 1.06, r) * exp(-(r - 1.06) * 2.2);
  float bend = 0.35 + 0.65 * abs(q.y) / max(r, 1e-3);
  float swirl = fbm(vec2(ang * 3.0 - uTime * 0.12, r * 4.0));
  col += mix(ORANGE, mix(GOLD, CORE, exp(-(r - 1.0) * 12.0)), exp(-(r - 1.0) * 2.5)) * halo * bend * (0.6 + 0.9 * swirl) * 2.0;

  // Photon ring: thin, warm white, just outside the shadow.
  col += CORE * exp(-pow((r - 1.035) / 0.022, 2.0)) * 1.5;

  // The shadow.
  col *= smoothstep(0.985, 1.0, r);

  // Front accretion disk: a flattened ring, turbulent, rotating (faster
  // inside), brighter on the side turning toward us (Doppler).
  vec2 d = vec2(q.x, q.y / 0.12);
  float dr = length(d);
  float band = smoothstep(1.15, 1.45, dr) * (1.0 - smoothstep(2.0, 3.4, dr)) * exp(-(dr - 1.45) * 0.4);
  float turb = fbm(vec2(atan(d.y, d.x) * 4.0 + uTime * 0.3 / dr, dr * 2.2));
  float doppler = 1.0 + 0.55 * (-q.x / max(dr, 1e-3));
  vec3 diskCol = mix(ORANGE, mix(GOLD, CORE, exp(-(dr - 1.3) * 1.2)), exp(-(dr - 1.3) * 0.45));
  // Over the shadow only the near (lower) half shows; the far half is behind it.
  float behind = step(r, 1.0) * step(0.0, q.y);
  col += diskCol * band * (0.5 + 1.1 * turb) * doppler * (1.0 - 0.9 * behind) * 1.8;

  col = 1.0 - exp(-col * 1.6); // soft highlight roll-off
  gl_FragColor = vec4(col, uOpacity);
}
