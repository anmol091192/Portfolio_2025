/**
 * Flight to infinity: the game's GLSL. Everything is procedural (no image
 * files) and cheap: value noise with at most 4 octaves, no texture reads.
 */

const NOISE = /* glsl */ `
  // Integer hash of a lattice corner: exact, so the two cells that share
  // a corner always agree on its value. (A fract(sin(x) * 43758.0) hash
  // magnifies rounding, which differs between call sites and GPUs, into
  // hard-edged blocks along the cell borders.)
  float hash(ivec2 c) {
    uvec2 q = uvec2(c + 32768);
    uint h = q.x * 1597334677u ^ q.y * 3812015801u;
    h = (h ^ (h >> 16u)) * 2246822519u;
    h ^= h >> 13u;
    return float(h & 0xffffffu) / 16777215.0;
  }
  float noise(vec2 p) {
    vec2 fl = floor(p), f = p - fl;
    ivec2 i = ivec2(fl);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + ivec2(1, 0)), u.x), mix(hash(i + ivec2(0, 1)), hash(i + ivec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
  // Three octaves: for the quarter-size sky, where a fourth shows as blocks.
  float fbm3(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v * 1.14;
  }
`;

export const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

/** Stars rushing past: each point wraps from far ahead to behind the camera. */
export const WARP_VERT = /* glsl */ `
  uniform float uTravel;
  uniform float uPixelRatio;
  attribute float aSize;
  varying float vFade;
  void main() {
    vec3 p = position;
    p.z = mod(p.z + uTravel + 300.0, 310.0) - 300.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = -mv.z;
    gl_PointSize = aSize * uPixelRatio * (1.0 + 30.0 / max(depth, 1.0));
    vFade = smoothstep(300.0, 180.0, depth) * smoothstep(1.0, 8.0, depth);
  }
`;
export const WARP_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying float vFade;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vFade;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

/** The chapter's sky: a gradient, drifting nebula clouds and the Milky Way's band. */
export const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uBottom;
  uniform vec3 uHaze;
  uniform float uHazeAmount;
  uniform float uBand;
  uniform float uTime;
  uniform float uAspect;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));
    vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y) * 2.4;
    float n = fbm3(p + vec2(uTime * 0.012, uTime * 0.004));
    // Low frequencies only: the sky is drawn at quarter size, where finer
    // noise would show as stair-steps.
    float n2 = fbm3(p * 1.3 - vec2(uTime * 0.008, 0.0) + 7.0);
    float cloud = smoothstep(0.36, 1.0, n) * (0.6 + 0.4 * n2);
    col += uHaze * cloud * uHazeAmount;
    float y = vUv.y - 0.62 - (vUv.x - 0.5) * 0.45;
    float band = exp(-y * y * 40.0) * (0.35 + 0.65 * n2);
    col += vec3(0.42, 0.45, 0.62) * band * uBand * 0.3;
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Instanced additive glows (comet comas, stars, jet knots, hot gas), always facing the camera. */
export const GLOW_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    vUv = uv;
    vColor = aColor;
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xy += position.xy * aSize;
    gl_Position = projectionMatrix * mv;
  }
`;
export const GLOW_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float halo = pow(max(0.0, 1.0 - d), 2.6);
    float core = smoothstep(0.22, 0.0, d);
    float a = halo * 0.8 + core;
    gl_FragColor = vec4(vColor * a, a);
  }
`;

/** A comet's tail: a cone from the nucleus, fading away from it. */
export const TAIL_VERT = /* glsl */ `
  varying float vAlong;
  varying float vAcross;
  void main() {
    vAlong = position.z;
    vAcross = length(position.xy) / max(position.z, 0.001);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
export const TAIL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlong;
  void main() {
    float a = pow(1.0 - clamp(vAlong, 0.0, 1.0), 1.6) * smoothstep(0.0, 0.08, vAlong) * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

/**
 * A galaxy on a camera-facing card: a bulge, log-spiral arms with clumps
 * of young stars and, seen edge-on, a dust lane. uSquash < 1 tilts it.
 */
export const GALAXY_FRAG = /* glsl */ `
  uniform float uSquash;
  uniform float uArms;
  uniform float uTwist;
  uniform float uBulge;
  uniform float uDust;
  uniform float uIrregular;
  uniform float uSeed;
  uniform float uRotate;
  uniform float uOpacity;
  uniform float uTime;
  uniform vec3 uCore;
  uniform vec3 uArm;
  uniform vec3 uKnot;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 q = (vUv - 0.5) * 2.0;
    float edge = smoothstep(1.0, 0.55, length(q));
    vec2 p = vec2(q.x, q.y / uSquash);
    float c = cos(uRotate), s = sin(uRotate);
    p = mat2(c, -s, s, c) * p;
    float r = length(p);
    float a = atan(p.y, p.x) - uTime * 0.02;
    float n = fbm(p * 3.5 + uSeed);
    float spiral = cos(uArms * (a - log(r + 0.02) * uTwist) + uSeed);
    float arms = smoothstep(0.1, 1.0, spiral * 0.5 + 0.5) * exp(-r * 2.4) * (0.45 + 0.9 * n);
    float blobs = smoothstep(0.5, 0.85, n) * exp(-r * 2.0);
    arms = mix(arms, blobs * 1.4, uIrregular);
    float disk = exp(-r * 3.2) * 0.35;
    float bulge = exp(-r * r * uBulge);
    float knots = pow(max(0.0, fbm(p * 9.0 + uSeed * 2.0) - 0.55), 2.0) * 14.0 * arms;
    float lane = uDust * smoothstep(0.05, 0.0, abs(q.y + 0.02)) * smoothstep(0.95, 0.15, abs(q.x));
    // The core stays under white so the arms around it still read.
    vec3 col = uCore * bulge * 0.95 + uArm * (arms * 1.25 + disk) + uKnot * knots;
    col *= 1.0 - lane * 0.9;
    gl_FragColor = vec4(col * edge * uOpacity, 1.0);
  }
`;

/** A quasar's jet: a narrow beam with bright knots running outward. */
export const JET_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float x = (vUv.x - 0.5) * 2.0;
    float y = vUv.y;
    float width = 0.05 + 0.14 * y;
    float beam = exp(-pow(x / width, 2.0));
    float knots = pow(0.5 + 0.5 * sin(y * 46.0 - uTime * 5.0), 8.0);
    vec3 col = mix(vec3(1.0, 0.92, 0.78), vec3(0.55, 0.7, 1.0), y);
    float a = beam * (0.35 + 1.3 * knots) * pow(1.0 - y, 1.3) * smoothstep(0.0, 0.03, y) * uOpacity;
    gl_FragColor = vec4(col * a, a);
  }
`;

/** A giant planet: latitude bands stirred by noise, an optional storm, lit from behind the camera, with an atmosphere rim. */
export const PLANET_VERT = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vLocal = position;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const PLANET_FRAG = /* glsl */ `
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  uniform vec3 uAtmo;
  uniform vec3 uSun;
  uniform float uBands;
  uniform float uTurb;
  uniform float uStorm;
  uniform float uSeed;
  uniform float uOpacity;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vWorld;
  ${NOISE}
  void main() {
    vec3 p = normalize(vLocal);
    float lat = p.y;
    float lon = atan(p.z, p.x);
    // Noise from the position on the sphere, not the longitude: atan()
    // jumps from pi to -pi, which would leave a seam down one side.
    float n = fbm(vec2(p.x * 1.9 + uSeed, lat * 9.0) + vec2(p.z * 1.4, 0.0));
    float bands = sin(lat * uBands + n * uTurb * 3.0);
    vec3 col = mix(uA, uB, bands * 0.5 + 0.5);
    col = mix(col, uC, smoothstep(0.55, 0.95, fbm(vec2(p.x * 4.3 + p.z * 2.9, lat * 22.0) + uSeed)) * 0.45);
    vec2 spot = vec2((lon - 0.7) * 1.6, (lat + 0.35) * 5.0);
    col = mix(col, uC * 0.9, uStorm * smoothstep(1.0, 0.4, length(spot)));
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float light = max(dot(N, normalize(uSun)), 0.0);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 shade = col * (0.06 + 0.94 * light) + uAtmo * rim * (0.25 + 0.75 * light);
    gl_FragColor = vec4(shade, uOpacity);
  }
`;

/** Saturn's rings: bands of ice by radius, with the Cassini gap. */
export const RING_VERT = /* glsl */ `
  varying float vR;
  void main() {
    vR = length(position.xy);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
export const RING_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying float vR;
  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  void main() {
    float t = (vR - 1.25) / 1.1;
    float bands = 0.55 + 0.45 * sin(t * 90.0) * hash(floor(t * 40.0));
    float cassini = smoothstep(0.02, 0.0, abs(t - 0.62));
    float a = smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.9, t) * bands * (1.0 - cassini) * 0.85 * uOpacity;
    vec3 col = mix(vec3(0.78, 0.68, 0.5), vec3(0.95, 0.9, 0.78), t);
    gl_FragColor = vec4(col, a);
  }
`;
