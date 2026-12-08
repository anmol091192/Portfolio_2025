import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, ConeGeometry, DoubleSide, ShaderMaterial } from 'three';
import { mulberry32 } from '../lib/stars';
import { glowTexture } from './textures';
import { ignition } from '../lib/flame';

/**
 * The engine plume: an additive cone with scrolling noise, a short particle
 * trail and a soft glow sprite. Its look comes from flameAt(p) (pure); this
 * component only feeds those numbers to the GPU. `time` is 0 when frozen.
 */

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Cheap value noise; enough for a flicker, no texture lookups.
const FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uFlicker;
  uniform vec3 uCore;
  uniform vec3 uEdge;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 s = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), s.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), s.x), s.y);
  }
  void main() {
    float along = 1.0 - vUv.y;        // 1 at the nozzle, 0 at the tip
    float across = abs(vUv.x - 0.5) * 2.0;
    float n = noise(vec2(vUv.x * 6.0, vUv.y * 4.0 + uTime * 6.0));
    float body = smoothstep(0.0, 0.45, along) * (1.0 - across * across);
    float flick = 1.0 - uFlicker * 0.35 * n;
    vec3 color = mix(uEdge, uCore, pow(along, 2.5) * (1.0 - across));
    float alpha = clamp(body * flick * uIntensity * 1.2, 0.0, 1.0);
    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

const TRAIL = 24;

const Flame = ({ state, time = 0 }) => {
  const root = useRef();
  const cone = useRef();
  const trail = useRef();
  const glow = useRef();

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 1 },
          uFlicker: { value: 1 },
          uCore: { value: new Color() },
          uEdge: { value: new Color() },
        },
      }),
    []
  );
  // The frame loop writes uniforms through the mesh ref (three.js objects
  // are mutable by design); React only creates and disposes them.
  // Unit cone, wide end at the nozzle (y = 0), tip hanging to y = -1.
  const coneGeometry = useMemo(() => {
    const g = new ConeGeometry(1, 1, 24, 1, true);
    g.rotateX(Math.PI);
    g.translate(0, -0.5, 0);
    return g;
  }, []);
  const glowMap = useMemo(() => glowTexture(), []);
  const seeds = useMemo(() => {
    const r = mulberry32(5);
    return Array.from({ length: TRAIL }, () => [r(), r() * 2 - 1, r()]);
  }, []);
  const trailPositions = useMemo(() => new Float32Array(TRAIL * 3), []);

  useEffect(
    () => () => {
      material.dispose();
      coneGeometry.dispose();
      glowMap?.dispose();
    },
    [material, coneGeometry, glowMap]
  );

  useFrame(() => {
    const s = state.current;
    if (!s) return;
    // A cold engine (on the pad, before ignition) draws nothing at all.
    const lit = ignition(s);
    if (root.current) root.current.visible = lit > 0;
    if (lit === 0) return;
    const u = cone.current?.material.uniforms;
    if (!u) return;
    u.uTime.value = time.current ?? time;
    u.uIntensity.value = s.intensity;
    u.uFlicker.value = s.flicker;
    u.uCore.value.setRGB(...s.core);
    u.uEdge.value.setRGB(...s.edge);
    if (cone.current) {
      // width is the plume's diameter, length its height (rocket-box units).
      cone.current.scale.set(s.width / 2, s.length, s.width / 2);
    }
    if (glow.current) {
      const g = 0.1 + s.intensity * 0.06;
      glow.current.scale.set(g, g, 1);
      glow.current.material.color.setRGB(...s.edge);
      glow.current.material.opacity = Math.min(1, 0.35 + s.intensity * 0.3) * lit;
    }
    const t = time.current ?? time;
    const geom = trail.current?.geometry;
    if (geom) {
      const arr = geom.attributes.position.array;
      seeds.forEach(([phase, side, speed], i) => {
        const k = (phase + t * (0.6 + speed)) % 1;
        arr[i * 3] = side * s.width * 0.3 * (1 - k * 0.5);
        arr[i * 3 + 1] = -k * s.length * 1.6;
        arr[i * 3 + 2] = 0;
      });
      geom.attributes.position.needsUpdate = true;
      trail.current.material.color.setRGB(...s.edge);
    }
  });

  return (
    <group name="flame" ref={root}>
      <mesh name="flame-cone" ref={cone} material={material} geometry={coneGeometry} />
      <points name="flame-trail" ref={trail}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[trailPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial size={2} sizeAttenuation={false} transparent opacity={0.45} depthWrite={false} blending={AdditiveBlending} />
      </points>
      {glowMap && (
        <sprite name="engine-glow" ref={glow} position={[0, -0.02, 0.01]}>
          <spriteMaterial map={glowMap} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </sprite>
      )}
    </group>
  );
};

export default Flame;
