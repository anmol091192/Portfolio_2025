import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, Matrix4, Object3D, Quaternion, ShaderMaterial, Shape, Vector2, Vector3 } from 'three';
import { useJourney, useJourneyFlags } from '../hooks/useJourneyProgress';
import { liftoffAt } from '../lib/liftoff';
import { GROUND_RADIUS, GROUND_TOP, PAD_COLORS, padLayout, TOWER } from '../lib/launchPad';
import { stopProgress } from '../lib/progress';
import { DESKTOP_MIN_WIDTH, worldHeight } from '../lib/placement';
import { mulberry32 } from '../lib/stars';
import { glowTexture } from '../rocket/textures';
import { prefersReducedMotion } from '../../utils/scrollToSection';

/**
 * The launch pad and the take-off (plan Phase 5), positioned in the same
 * screen fractions as the static Home scenery (launchPad.js is shared by
 * both), so the switch from DOM to 3D is seamless.
 * Everything the visitor sees comes from liftoffAt(stopProgress) (pure); this
 * component only applies those numbers. Desktop only, like the rocket.
 */

const Z = -0.5; // just behind the rocket's plane
const SKY_DISTANCE = 160;

const SKY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
// The static pad gradient (journey.css .scene--pad), darkened toward space
// by uMix and slid down by uOffset as the ground falls away.
const SKY_FRAG = /* glsl */ `
  uniform float uMix;
  uniform float uOffset;
  varying vec2 vUv;
  vec3 sky(float y) {
    vec3 c0 = vec3(0.941, 0.639, 0.420); // #f0a36b
    vec3 c1 = vec3(0.710, 0.376, 0.478); // #b5607a
    vec3 c2 = vec3(0.231, 0.247, 0.420); // #3b3f6b
    vec3 c3 = vec3(0.071, 0.114, 0.212); // #121d36
    vec3 c4 = vec3(0.024, 0.043, 0.086); // #060b16
    if (y < 0.10) return mix(c0, c1, y / 0.10);
    if (y < 0.25) return mix(c1, c2, (y - 0.10) / 0.15);
    if (y < 0.50) return mix(c2, c3, (y - 0.25) / 0.25);
    return mix(c3, c4, clamp((y - 0.5) / 0.5, 0.0, 1.0));
  }
  void main() {
    float y = vUv.y + uOffset;
    vec3 space = vec3(0.012, 0.024, 0.059);
    gl_FragColor = vec4(mix(sky(y), space, uMix), 1.0);
  }
`;

const TOWER_BRACES = 10;

const EarthScene = () => {
  const journey = useJourney();
  const { freeze, tier } = useJourneyFlags();
  const { camera, size } = useThree();
  const getThree = useThree((s) => s.get);
  const ground = useRef();
  const arm = useRef();
  const sky = useRef();
  const flash = useRef();
  const smoke = useRef();
  const fog = useRef();
  const lights = useRef();
  const streaks = useRef();
  const time = useRef(0);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const desktop = size.width >= DESKTOP_MIN_WIDTH;

  const D = camera.position.z - Z;
  const H = worldHeight(camera.fov, D);
  const aspect = size.width / size.height;
  const W = H * aspect;
  // Screen fraction (x of width, y of height, from the top-left) -> world.
  const at = (x, y) => [(x - 0.5) * W, (0.5 - y) * H, 0];

  const skyMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        depthWrite: false,
        uniforms: { uMix: { value: 0 }, uOffset: { value: 0 } },
      }),
    []
  );
  const glow = useMemo(() => glowTexture(), []);
  useEffect(
    () => () => {
      skyMaterial.dispose();
      glow?.dispose();
      // Leave the camera centred for the scenes that follow.
      getThree().camera.position.set(0, 0, getThree().camera.position.z);
    },
    [skyMaterial, glow, getThree]
  );

  // The pad, side-on: hardstand on the ground, mount, table, clamps.
  const pad = useMemo(() => padLayout(aspect), [aspect]);
  const padShapes = useMemo(() => {
    const shape = (poly) => new Shape(poly.map(([x, y]) => new Vector2(...at(x, y))));
    return {
      hardstand: shape(pad.hardstand),
      hardstandEdge: shape(pad.hardstandEdge),
      mount: shape(pad.mount),
      exhaust: shape(pad.exhaust),
      table: shape(pad.table),
      tableEdge: shape(pad.tableEdge),
      clamps: pad.clamps.map(shape),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `at` derives from W and H
  }, [pad, W, H]);

  // Lattice tower: two rails and zig-zag braces, one InstancedMesh, standing on the hardstand.
  const towerX = TOWER.x + 15 / size.width;
  const towerTop = TOWER.top;
  const towerBottom = pad.deckY;
  const railGap = 24 / size.width;
  const towerMatrices = useMemo(() => {
    const out = [];
    const o = new Object3D();
    const th = 3 / size.height;
    const p = (x, y) => new Vector3(...at(x, y));
    const beam = (a, b) => {
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const dir = b.clone().sub(a);
      o.position.copy(mid);
      o.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize()));
      o.scale.set(th * H, dir.length(), th * H);
      o.updateMatrix();
      out.push(o.matrix.clone());
    };
    const l = towerX - railGap / 2;
    const r = towerX + railGap / 2;
    beam(p(l, towerTop), p(l, towerBottom));
    beam(p(r, towerTop), p(r, towerBottom));
    for (let i = 0; i < TOWER_BRACES; i += 1) {
      const y0 = towerTop + ((towerBottom - towerTop) * i) / TOWER_BRACES;
      const y1 = towerTop + ((towerBottom - towerTop) * (i + 1)) / TOWER_BRACES;
      beam(i % 2 ? p(r, y0) : p(l, y0), i % 2 ? p(l, y1) : p(r, y1));
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `at` derives from these inputs
  }, [W, H, towerX, railGap]);

  const seeded = useMemo(() => {
    const r = mulberry32(42);
    const city = [];
    for (let i = 0; i < 70; i += 1) city.push(...at(r(), 0.885 + r() * 0.08));
    const mist = [];
    for (let i = 0; i < 60; i += 1) mist.push(...at(0.69 + r() * 0.1, pad.deckY - 0.03 + r() * 0.03));
    const puffs = Array.from({ length: 14 }, () => [r() * 2 - 1, r(), 0.6 + r() * 0.8]);
    const lines = [];
    for (let i = 0; i < 40; i += 1) {
      const [x, y] = at(r(), r() * 2 - 0.5);
      const len = (0.05 + r() * 0.12) * H;
      lines.push(x, y, 0, x, y - len, 0);
    }
    return { city: new Float32Array(city), mist: new Float32Array(mist), puffs, lines: new Float32Array(lines) };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `at` derives from W and H
  }, [W, H, pad]);

  const towerMesh = useRef();
  useEffect(() => {
    const mesh = towerMesh.current;
    if (!mesh) return;
    towerMatrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, [towerMatrices]);

  const smokeMatrix = useRef(new Matrix4());

  useFrame((state, dt) => {
    if (!desktop) return;
    if (!freeze) time.current += dt;
    const sp = stopProgress(journey.current, 'home');
    const lo = liftoffAt(sp, { reducedMotion: reduced, tier });

    if (ground.current) ground.current.position.y = -lo.groundOffset * H;
    if (arm.current) arm.current.rotation.z = (lo.armAngle * Math.PI) / 180;
    if (sky.current) {
      sky.current.material.uniforms.uMix.value = lo.skyMix;
      sky.current.material.uniforms.uOffset.value = -lo.groundOffset * 0.35;
    }
    if (flash.current) {
      flash.current.material.opacity = lo.flash * 0.85;
      flash.current.visible = lo.flash > 0.001;
    }
    if (lights.current) lights.current.children.forEach((c) => (c.material.opacity = 0.07 * (1 - lo.skyMix)));
    if (fog.current) fog.current.material.opacity = 0.4 * (1 - lo.flame * 0.6);
    if (streaks.current) {
      streaks.current.material.opacity = lo.streaks * 0.5;
      streaks.current.visible = lo.streaks > 0.001;
      streaks.current.position.y = -((sp * 6) % 1) * H;
    }
    if (smoke.current) {
      const base = new Vector3(...at(0.74, pad.deckY - 0.01));
      seeded.puffs.forEach(([side, phase, scale], i) => {
        const grow = lo.smoke * (0.5 + phase);
        const s = scale * grow * 0.22 * H;
        smokeMatrix.current.makeScale(Math.max(s, 1e-4), Math.max(s, 1e-4), 1);
        smokeMatrix.current.setPosition(base.x + side * grow * 0.18 * W, base.y + phase * grow * 0.08 * H, 0.1);
        smoke.current.setMatrixAt(i, smokeMatrix.current);
      });
      smoke.current.instanceMatrix.needsUpdate = true;
      smoke.current.material.opacity = Math.min(1, lo.smoke) * 0.8;
      smoke.current.visible = lo.smoke > 0.001;
    }
    // Shake moves the camera; a tiny, fast wobble, only while it lasts.
    const t = time.current;
    state.camera.position.x = lo.shake * 0.006 * H * Math.sin(t * 47);
    state.camera.position.y = lo.shake * 0.006 * H * Math.sin(t * 61 + 1.3);
  });

  if (!desktop) return null;
  const skyH = worldHeight(camera.fov, camera.position.z + SKY_DISTANCE);
  const rocketW = 0.38 * (104 / 700) * size.height; // px, the pad rocket's hull width

  return (
    <group name="earth">
      <mesh ref={sky} name="sky" position={[0, 0, -SKY_DISTANCE]} renderOrder={-20} material={skyMaterial}>
        <planeGeometry args={[skyH * aspect * 1.05, skyH * 1.05]} />
      </mesh>

      <group position={[0, 0, Z]}>
        <group ref={ground} name="ground">
          <mesh name="horizon" position={[0, (0.5 - GROUND_TOP) * H - GROUND_RADIUS * H, 0]}>
            <circleGeometry args={[GROUND_RADIUS * H, 256]} />
            <meshBasicMaterial color="#05080f" />
          </mesh>
          <points name="city-lights">
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" args={[seeded.city, 3]} />
            </bufferGeometry>
            <pointsMaterial color="#ffc27a" size={2} sizeAttenuation={false} transparent opacity={0.8} />
          </points>
          <sprite name="pad-glow" position={at(0.74, 0.74)} scale={[0.32 * W, 0.42 * H, 1]}>
            <spriteMaterial map={glow} color="#ffe0b4" transparent opacity={0.35} depthWrite={false} blending={AdditiveBlending} />
          </sprite>
          <instancedMesh ref={towerMesh} name="tower" args={[undefined, undefined, 2 + TOWER_BRACES]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial color="#1e2a40" />
          </instancedMesh>
          <group ref={arm} name="service-arm" position={at(towerX - railGap / 2, 0.56)}>
            <mesh position={[-((towerX - railGap / 2 - 0.74) * W - (rocketW / 2 / size.height) * H) / 2, 0, 0]}>
              <boxGeometry args={[(towerX - railGap / 2 - 0.74) * W - (rocketW / 2 / size.height) * H, (4 / size.height) * H, 0.01]} />
              <meshBasicMaterial color="#26344f" />
            </mesh>
          </group>
          {/* Behind the horizon, so its base sinks into the ground. */}
          <mesh name="pad-hardstand" position={[0, 0, -0.02]}>
            <shapeGeometry args={[padShapes.hardstand]} />
            <meshBasicMaterial color={PAD_COLORS.hardstand} />
          </mesh>
          <group name="launch-pad" position={[0, 0, 0.01]}>
            {[
              ['pad-hardstand-edge', padShapes.hardstandEdge, PAD_COLORS.edge, 0],
              ['pad-mount', padShapes.mount, PAD_COLORS.mount, 0.01],
              ['pad-exhaust', padShapes.exhaust, PAD_COLORS.exhaust, 0.02],
              ['pad-table', padShapes.table, PAD_COLORS.table, 0.02],
              ['pad-table-edge', padShapes.tableEdge, PAD_COLORS.edge, 0.03],
              ...padShapes.clamps.map((c, i) => [`pad-clamp-${i}`, c, PAD_COLORS.clamp, 0.01]),
            ].map(([name, shape, color, z]) => (
              <mesh key={name} name={name} position={[0, 0, z]}>
                <shapeGeometry args={[shape]} />
                <meshBasicMaterial color={color} />
              </mesh>
            ))}
            {pad.lights.map(([x, y]) => (
              <sprite key={x} position={[at(x, y)[0], at(x, y)[1], 0.04]} scale={[0.014 * H, 0.014 * H, 1]}>
                <spriteMaterial map={glow} color={PAD_COLORS.light} transparent depthWrite={false} blending={AdditiveBlending} />
              </sprite>
            ))}
          </group>
          <group ref={lights} name="searchlights">
            {[
              [0.6, 0.35],
              [0.9, -0.35],
            ].map(([x, tilt]) => (
              <mesh key={x} position={at(x, 0.62)} rotation={[0, 0, tilt]}>
                <coneGeometry args={[0.07 * W, 0.5 * H, 24, 1, true]} />
                <meshBasicMaterial color="#fff2d6" transparent opacity={0.07} depthWrite={false} blending={AdditiveBlending} />
              </mesh>
            ))}
          </group>
          <points ref={fog} name="cryo-fog">
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" args={[seeded.mist, 3]} />
            </bufferGeometry>
            <pointsMaterial map={glow} color="#dfe8ff" size={26} sizeAttenuation={false} transparent opacity={0.4} depthWrite={false} />
          </points>
          <instancedMesh ref={smoke} name="smoke" args={[undefined, undefined, seeded.puffs.length]} visible={false}>
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial map={glow} color="#d6ccdb" transparent opacity={0} depthWrite={false} />
          </instancedMesh>
        </group>

        <lineSegments ref={streaks} name="speed-streaks" visible={false}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[seeded.lines, 3]} />
          </bufferGeometry>
          <lineBasicMaterial color="#cfe0ff" transparent opacity={0} />
        </lineSegments>
      </group>

      <mesh ref={flash} name="ignition-flash" position={[0, 0, 1]} renderOrder={50} visible={false}>
        <planeGeometry args={[W * 1.2, H * 1.2]} />
        <meshBasicMaterial color="#fff6e8" transparent opacity={0} depthTest={false} depthWrite={false} blending={AdditiveBlending} />
      </mesh>
    </group>
  );
};

export default EarthScene;
