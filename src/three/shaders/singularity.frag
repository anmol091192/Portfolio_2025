// The Singularity (plan Phase 6): one bright point with radial light
// streaks, a repeating conic pattern masked by a radial falloff and turning
// slowly, warm near the core and violet further out.

uniform float uTime;
uniform vec2 uCenter;     // GL pixels, origin bottom left
uniform float uSize;      // core glow size, pixels
uniform vec2 uResolution; // CSS pixels
uniform float uOpacity;
varying vec2 vUv;

const vec3 WARM = vec3(1.0, 0.886, 0.69);  // #FFE2B0
const vec3 VIOLET = vec3(0.55, 0.1, 1.0);  // #8C1AFF
const float RAYS = 72.0;

float hash1(float n) {
  return fract(sin(n * 12.9898) * 43758.5453);
}

void main() {
  vec2 q = (vUv * uResolution - uCenter) / uSize;
  float r = length(q);
  float a = atan(q.y, q.x) / 6.28318530718 + 0.5 + uTime * 0.004;

  float s = a * RAYS;
  float k = mod(floor(s), RAYS); // the same ray on both sides of the seam
  float w = 0.06 + 0.16 * hash1(k);
  float streak = smoothstep(w, 0.0, abs(fract(s) - 0.5)) * (0.35 + 0.65 * hash1(k + 11.0));

  vec3 bg = mix(vec3(0.227, 0.141, 0.063), vec3(0.078, 0.039, 0.118), smoothstep(0.0, 2.5, r));
  bg = mix(bg, vec3(0.008, 0.004, 0.027), smoothstep(2.5, 7.0, r));

  vec3 col = bg + mix(WARM, VIOLET, smoothstep(0.3, 3.5, r)) * streak * exp(-r * 0.7) * 0.8;
  col += vec3(1.0) * (smoothstep(0.1, 0.0, r) + exp(-r * r * 18.0) * 0.6);
  col += WARM * exp(-r * 2.2) * 1.0 + VIOLET * exp(-r * 0.9) * 0.22;
  gl_FragColor = vec4(min(col, vec3(1.0)), uOpacity);
}
