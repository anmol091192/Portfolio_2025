// A spinning black hole seen almost edge-on, drawn on a full-screen plane
// (plan Phase 6). Units: q is the pixel offset from the centre divided by
// the shadow's radius, so the shadow is the unit disk whatever the screen.
//
// The look follows the classic lensed-disk renderings: one thin accretion
// disk, seen three times.
//   - The front of the disk crosses in front of the shadow as a thin band.
//   - Gravity bends the light from the far side of the disk up over the top
//     of the shadow, so it rises as a broad arch that settles back into
//     the flat disk at the sides.
//   - Light from the underside is bent under the bottom: a smaller ring.
//   - A thin photon ring hugs the shadow.
// Every image samples the same disk: rings of fine streaks, hotter
// inside, turning faster inside, brighter on the side turning toward us.

uniform float uTime;
uniform vec2 uCenter;     // GL pixels, origin bottom left
uniform float uRadius;    // shadow radius, pixels
uniform vec2 uResolution; // CSS pixels
uniform float uPush;      // camera zoom into the background
uniform float uDetail;    // 1: full noise, 0: fewer octaves (low tier)
uniform float uOpacity;
varying vec2 vUv;

const vec3 EMBER = vec3(0.42, 0.07, 0.02);   // deep red, the disk's cool outer edge
const vec3 ORANGE = vec3(1.0, 0.541, 0.239); // #FF8A3D
const vec3 GOLD = vec3(1.0, 0.812, 0.541);   // #FFCF8A
const vec3 CORE = vec3(1.0, 0.98, 0.93);

const float INNER = 1.3;  // disk inner edge (shadow radii)
const float OUTER = 4.4;  // disk outer edge
const float TILT = 0.13;  // how flat the front of the disk looks (edge-on ~ 0)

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

// The disk's light at radius rho and azimuth phi (0..1 brightness), with
// `side` (-1..1) for the Doppler boost: the left side turns toward us.
float disk(float rho, float phi, float side) {
  float edge = smoothstep(INNER, INNER + 0.12, rho) * (1.0 - smoothstep(OUTER * 0.62, OUTER, rho));
  float falloff = pow(INNER / max(rho, INNER), 1.1);
  // Rings of fine streaks: high frequency across the radius, stretched
  // along the orbit, turning faster near the centre.
  float spin = phi * 1.6 - uTime * 0.5 / (rho * rho);
  float streaks = fbm(vec2(rho * 15.0, spin));
  float fine = noise(vec2(rho * 46.0, spin * 2.0));
  float bands = 0.12 + 1.25 * smoothstep(0.28, 0.72, streaks) + 0.25 * fine;
  float doppler = 1.0 + 0.32 * side;
  return edge * falloff * bands * doppler;
}

// Brightness -> colour: ember red, orange, gold, white-hot.
vec3 heat(float b) {
  vec3 c = mix(EMBER, ORANGE, smoothstep(0.08, 0.6, b));
  c = mix(c, GOLD, smoothstep(0.85, 1.35, b));
  return mix(c, CORE, smoothstep(1.5, 2.2, b));
}

void main() {
  vec2 px = vUv * uResolution;
  vec2 q = (px - uCenter) / uRadius;
  float r = length(q);
  float outside = smoothstep(0.985, 1.0, r);

  // Background: stars pushed outward near the shadow (lensing), over a
  // faint warm glow like the static scene's.
  vec2 lensed = q * (1.0 + 0.9 / max(r * r, 0.2));
  vec3 col = vec3(0.004, 0.004, 0.016) + vec3(0.06, 0.025, 0.012) * exp(-r * 0.6);
  col += stars(lensed * uRadius / uPush + uCenter) * vec3(0.85, 0.88, 1.0) * smoothstep(1.4, 2.4, r);

  // The far side, bent over the top. A disk ring of radius rho appears as
  // a bell over the shadow: v(rho) tall at the centre (nearly a circle at
  // the inner edge, taller further out), settling into the flat disk at
  // x = +-rho. Its height grows with rho, so find rho by bisection.
  if (q.y > 0.0) {
    float lo = INNER * 0.9;
    float hi = OUTER * 1.1;
    for (int i = 0; i < 12; i++) {
      float mid = 0.5 * (lo + hi);
      float v = INNER + 0.3 * (mid - INNER);
      float h = v * pow(max(0.0, 1.0 - (q.x * q.x) / (mid * mid)), 1.6);
      if (h < q.y) lo = mid; else hi = mid;
    }
    float rho = 0.5 * (lo + hi);
    float b = disk(rho, atan(q.y, q.x), -q.x / max(rho, 1e-3)) * 1.1;
    col += heat(b) * b * outside;
  }

  // The underside, bent under the bottom: a smaller, nearly circular ring
  // just outside the shadow (radius 1.16 to ~1.7 maps onto the whole disk).
  if (q.y < 0.0) {
    float rho = INNER + (r - 1.16) * 5.6;
    float phi = atan(q.y, q.x);
    float b = disk(rho, phi + 3.1, -q.x / max(r, 1e-3)) * 0.75 * smoothstep(1.14, 1.2, r);
    col += heat(b) * b * outside;
  }

  // Photon ring: a thin gold line right at the shadow's edge.
  col += GOLD * exp(-pow((r - 1.02) / 0.009, 2.0)) * 0.8;

  // The shadow.
  col *= outside;

  // The disk itself, seen nearly edge-on: a thin ellipse. Its near half
  // (below the centre) crosses in front of the shadow; its far half is
  // hidden behind the shadow and only shows beside it.
  vec2 d = vec2(q.x, q.y / TILT);
  float rhoF = length(d);
  float near = mix(outside, 1.0, step(q.y, 0.0));
  float bF = disk(rhoF, atan(d.y, d.x), -q.x / max(rhoF, 1e-3)) * 1.9 * near;
  col = col * (1.0 - 0.85 * smoothstep(0.0, 0.3, bF)) + heat(bF) * bF;

  // Soft highlight roll-off on the brightest channel, so hot orange stays
  // orange instead of washing out to cream.
  float peak = max(col.r, max(col.g, col.b));
  col *= (1.0 - exp(-peak * 1.9)) / max(peak, 1e-4);
  gl_FragColor = vec4(col, uOpacity);
}
