import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, Color, DoubleSide, ShaderMaterial, Vector3 } from 'three';
import BLACK_HOLE_FRAG from '../../three/shaders/blackHole.frag?raw';
import SINGULARITY_FRAG from '../../three/shaders/singularity.frag?raw';
import { mulberry32 } from '../../three/lib/stars';
import { GALAXY_FRAG, PLANET_FRAG, PLANET_VERT, QUAD_VERT, RING_FRAG, RING_VERT } from './shaders';
import { pinToCamera, SCREEN_MARGIN, viewSize } from './view';

/** A colour as the shaders write it (they output display colours directly, like the site's). */
const display = (hex) => new Color(hex).convertLinearToSRGB();

/** Galaxy looks, after the real ones (tilt, arms, bulge, dust lane, colours). */
export const LOOKS = {
  andromeda: { squash: 0.3, arms: 2, twist: 1.7, bulge: 5, dust: 0.55, irregular: 0.15, rotate: 0.35, core: [1, 0.78, 0.5], arm: [0.5, 0.58, 0.9], knot: [0.6, 0.72, 1] },
  faceon: { squash: 0.85, arms: 2, twist: 1.2, bulge: 16, dust: 0, irregular: 0.35, rotate: 1.1, core: [0.95, 0.9, 0.8], arm: [0.42, 0.6, 1], knot: [1, 0.48, 0.78] },
  whirlpool: { squash: 0.92, arms: 2, twist: 2.3, bulge: 16, dust: 0, irregular: 0.1, rotate: 2.2, core: [1, 0.84, 0.58], arm: [0.48, 0.6, 1], knot: [1, 0.45, 0.65] },
  sombrero: { squash: 0.2, arms: 0, twist: 0, bulge: 2.6, dust: 1, irregular: 0, rotate: 0, core: [1, 0.88, 0.7], arm: [0.75, 0.72, 0.7], knot: [0.9, 0.85, 0.8] },
  irregular: { squash: 0.6, arms: 0, twist: 0, bulge: 3, dust: 0, irregular: 0.85, rotate: 0.4, core: [0.85, 0.88, 1], arm: [0.55, 0.65, 1], knot: [1, 0.55, 0.75] },
  elliptical: { squash: 0.72, arms: 0, twist: 0, bulge: 4, dust: 0, irregular: 0, rotate: 0.5, core: [1, 0.9, 0.76], arm: [0.85, 0.78, 0.68], knot: [0, 0, 0] },
};

/** The planets we pass: bands, storms, atmosphere colour, axial tilt. */
export const PLANETS = {
  jupiter: { a: '#c49a72', b: '#eee0c8', c: '#a85d36', atmo: '#e8d7b5', bands: 18, turb: 1.2, storm: 1, tilt: 0.05 },
  saturn: { a: '#d6bc8a', b: '#efe1ba', c: '#b8955a', atmo: '#efe0b8', bands: 14, turb: 0.5, storm: 0, tilt: 0.47, rings: true },
  uranus: { a: '#9cd5db', b: '#bde8eb', c: '#86c2cc', atmo: '#a6f0ff', bands: 6, turb: 0.15, storm: 0, tilt: 1.71 },
  mars: { a: '#a8492a', b: '#cf7445', c: '#7a3018', atmo: '#e8a27a', bands: 3, turb: 1.6, storm: 0, tilt: 0.44 },
  // Pluto: rusty plains and the pale nitrogen-ice 'heart' (the storm patch), no bands to speak of.
  pluto: { a: '#7d5a44', b: '#a98466', c: '#f3e9da', atmo: '#b7c8e8', bands: 1, turb: 0.4, storm: 1, tilt: 0.3 },
  neptune: { a: '#2d5ccc', b: '#4d82ea', c: '#1b3a92', atmo: '#6e9bff', bands: 8, turb: 0.45, storm: 0.6, tilt: 0.49 },
};

// Light for the planets: the Sun is behind us once we head out of the Solar System.
const SUN_BEHIND = new Vector3(-0.5, 0.45, 0.75).normalize();

const galaxyMaterial = (look, seed) =>
  new ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader: GALAXY_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uSquash: { value: look.squash },
      uArms: { value: look.arms },
      uTwist: { value: look.twist },
      uBulge: { value: look.bulge },
      uDust: { value: look.dust },
      uIrregular: { value: look.irregular },
      uSeed: { value: seed },
      uRotate: { value: look.rotate },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uCore: { value: new Color(...look.core) },
      uArm: { value: new Color(...look.arm) },
      uKnot: { value: new Color(...look.knot) },
    },
  });

const setLook = (material, look) => {
  const u = material.uniforms;
  u.uSquash.value = look.squash;
  u.uArms.value = look.arms;
  u.uTwist.value = look.twist;
  u.uBulge.value = look.bulge;
  u.uDust.value = look.dust;
  u.uIrregular.value = look.irregular;
  u.uRotate.value = look.rotate;
  u.uCore.value.setRGB(...look.core);
  u.uArm.value.setRGB(...look.arm);
  u.uKnot.value.setRGB(...look.knot);
};

const useDisposeAll = (items) => useEffect(() => () => items.forEach((m) => m.dispose()), [items]);

/** Fades in an object that spawned nearer than usual, over about a second. */
const ageFade = (g, o) => Math.min(1, (g.time - (o.born ?? -9)) / 1.2);

const PASSING_POOL = 5; // a cluster is four at once

/** Galaxies drifting past beside the path: the Magellanic Clouds, Andromeda's satellites, the Coma Cluster. */
const PassingGalaxies = ({ gameRef }) => {
  const meshes = useRef([]);
  const materials = useMemo(() => Array.from({ length: PASSING_POOL }, (_, i) => galaxyMaterial(LOOKS.elliptical, i * 3.7)), []);
  useDisposeAll(materials);
  useFrame((_, dt) => {
    let n = 0;
    for (const o of gameRef.current.objects) {
      if (o.kind !== 'galaxy' || n >= materials.length) continue;
      const mesh = meshes.current[n];
      if (mesh.userData.id !== o.id) {
        mesh.userData.id = o.id;
        setLook(mesh.material, LOOKS[o.look] || LOOKS.elliptical);
      }
      mesh.position.set(o.x, o.y, o.z);
      mesh.scale.setScalar(o.r);
      mesh.material.uniforms.uOpacity.value = Math.min(1, (o.z + 170) / 60) * Math.min(1, (8 - o.z) / 20) * ageFade(gameRef.current, o);
      mesh.material.uniforms.uTime.value += dt;
      mesh.visible = true;
      n += 1;
    }
    for (let i = n; i < materials.length; i += 1) meshes.current[i].visible = false;
  });
  return materials.map((material, i) => (
    <mesh key={i} ref={(el) => (meshes.current[i] = el)} material={material} visible={false} frustumCulled={false} renderOrder={-5}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  ));
};

/**
 * The big galaxy ahead (Andromeda, the Whirlpool, the Sombrero): far off at
 * first, it grows as we close in and finally swings past to one side.
 */
const BackdropGalaxy = ({ gameRef }) => {
  const mesh = useRef();
  const material = useMemo(() => galaxyMaterial(LOOKS.andromeda, 2.1), []);
  useDisposeAll(useMemo(() => [material], [material]));
  useFrame((_, dt) => {
    const g = gameRef.current;
    const b = g.backdrop;
    if (!mesh.current) return;
    const on = b && b.kind === 'galaxy' && g.phase !== 'won';
    mesh.current.visible = Boolean(on);
    if (!on) return;
    if (mesh.current.userData.name !== b.name) {
      mesh.current.userData.name = b.name;
      setLook(material, LOOKS[b.look] || LOOKS.faceon);
    }
    // This backdrop's window: from its start until we reach it.
    const end = b.arrive ?? g.chapters[g.chapter].rules.duration;
    const p = Math.min(1, Math.max(0, (g.t - b.t) / (end - b.t)));
    const side = b.name.length % 2 ? 1 : -1;
    mesh.current.position.set(side * (14 + 150 * p ** 3), 26 - 10 * p, -265 + 60 * p);
    mesh.current.scale.setScalar(60 + 110 * p * p);
    material.uniforms.uOpacity.value = Math.min(1, (g.t - b.t) / 2.5, (1 - p) / 0.12);
    material.uniforms.uTime.value += dt * 3;
  });
  return (
    <mesh ref={mesh} material={material} visible={false} frustumCulled={false} renderOrder={-7}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
};

const DISTANT = 9;

/** Faint galaxies dotting the sky once we leave the Solar System. */
const DistantGalaxies = ({ sky }) => {
  const group = useRef();
  const { camera } = useThree();
  const items = useMemo(() => {
    const rng = mulberry32(77);
    const looks = ['faceon', 'elliptical', 'andromeda', 'whirlpool', 'elliptical', 'faceon', 'sombrero', 'elliptical', 'faceon'];
    return Array.from({ length: DISTANT }, (_, i) => {
      const look = LOOKS[looks[i]];
      return {
        material: galaxyMaterial({ ...look, rotate: rng() * 3 }, rng() * 10),
        position: [(rng() - 0.5) * 420, 10 + rng() * 120, -300],
        scale: 5 + rng() * 9,
      };
    });
  }, []);
  useDisposeAll(useMemo(() => items.map((i) => i.material), [items]));
  useFrame(() => {
    const amount = sky.current?.galaxies ?? 0;
    if (!group.current) return;
    group.current.visible = amount > 0.01;
    group.current.position.x = camera.position.x * 0.9; // so far away they barely move
    items.forEach((it) => (it.material.uniforms.uOpacity.value = amount * 0.75));
  });
  return (
    <group ref={group} visible={false}>
      {items.map((it, i) => (
        <mesh key={i} material={it.material} position={it.position} scale={it.scale} renderOrder={-8} frustumCulled={false}>
          <planeGeometry args={[2, 2]} />
        </mesh>
      ))}
    </group>
  );
};

const planetMaterial = () =>
  new ShaderMaterial({
    vertexShader: PLANET_VERT,
    fragmentShader: PLANET_FRAG,
    transparent: true,
    uniforms: {
      uA: { value: new Color() },
      uB: { value: new Color() },
      uC: { value: new Color() },
      uAtmo: { value: new Color() },
      uSun: { value: SUN_BEHIND.clone() },
      uBands: { value: 10 },
      uTurb: { value: 0.5 },
      uStorm: { value: 0 },
      uSeed: { value: 0 },
      uOpacity: { value: 0 },
    },
  });

const PLANET_POOL = 3;

/** Jupiter, Saturn (with its rings), Uranus and Neptune passing beside the path. */
const Planets = ({ gameRef }) => {
  const groups = useRef([]);
  const spheres = useRef([]);
  const rings = useRef([]);
  const materials = useMemo(() => Array.from({ length: PLANET_POOL }, planetMaterial), []);
  const ringMaterials = useMemo(
    () =>
      Array.from(
        { length: PLANET_POOL },
        () =>
          new ShaderMaterial({
            vertexShader: RING_VERT,
            fragmentShader: RING_FRAG,
            transparent: true,
            depthWrite: false,
            side: DoubleSide,
            uniforms: { uOpacity: { value: 0 } },
          })
      ),
    []
  );
  useDisposeAll(useMemo(() => [...materials, ...ringMaterials], [materials, ringMaterials]));

  useFrame((_, dt) => {
    let n = 0;
    for (const o of gameRef.current.objects) {
      if (o.kind !== 'planet' || n >= PLANET_POOL) continue;
      const group = groups.current[n];
      const look = PLANETS[o.look] || PLANETS.neptune;
      const u = materials[n].uniforms;
      if (group.userData.id !== o.id) {
        group.userData.id = o.id;
        u.uA.value.copy(display(look.a));
        u.uB.value.copy(display(look.b));
        u.uC.value.copy(display(look.c));
        u.uAtmo.value.copy(display(look.atmo));
        u.uBands.value = look.bands;
        u.uTurb.value = look.turb;
        u.uStorm.value = look.storm;
        u.uSeed.value = (o.id * 1.7) % 9;
        group.rotation.set(0, 0, look.tilt);
        rings.current[n].visible = Boolean(look.rings);
      }
      group.position.set(o.x, o.y, o.z);
      group.scale.setScalar(o.r);
      spheres.current[n].rotation.y += dt * 0.05;
      const fade = Math.min(1, (o.z + 170) / 50, ageFade(gameRef.current, o));
      u.uOpacity.value = fade;
      ringMaterials[n].uniforms.uOpacity.value = fade;
      group.visible = true;
      n += 1;
    }
    for (let i = n; i < PLANET_POOL; i += 1) groups.current[i].visible = false;
  });

  return materials.map((material, i) => (
    <group key={i} ref={(el) => (groups.current[i] = el)} visible={false}>
      <mesh ref={(el) => (spheres.current[i] = el)} material={material} renderOrder={-4}>
        <sphereGeometry args={[1, 48, 32]} />
      </mesh>
      <mesh ref={(el) => (rings.current[i] = el)} material={ringMaterials[i]} rotation={[-Math.PI / 2 + 0.32, 0, 0]} visible={false} renderOrder={-3}>
        <ringGeometry args={[1.25, 2.35, 96, 1]} />
      </mesh>
    </group>
  ));
};

/** Voyager 1, drifting past at the edge of the Solar System: dish, bus, booms. */
const Voyager = ({ gameRef }) => {
  const ref = useRef();
  useFrame((_, dt) => {
    const o = gameRef.current.objects.find((x) => x.kind === 'voyager');
    if (!ref.current) return;
    ref.current.visible = Boolean(o);
    if (!o) return;
    ref.current.position.set(o.x, o.y, o.z);
    ref.current.scale.setScalar(o.r * 2.2);
    ref.current.rotation.y += dt * 0.3;
  });
  return (
    <group ref={ref} visible={false} name="voyager">
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.25]}>
        <coneGeometry args={[0.55, 0.16, 24, 1, true]} />
        <meshStandardMaterial color="#eef1f6" metalness={0.3} roughness={0.4} side={DoubleSide} />
      </mesh>
      <mesh>
        <boxGeometry args={[0.34, 0.14, 0.34]} />
        <meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[0.75, 0, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 1.4, 6]} />
        <meshStandardMaterial color="#b8bfcc" />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.55, -0.05, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.9, 6]} />
        <meshStandardMaterial color="#8d95a6" />
      </mesh>
      <mesh position={[-1.0, -0.05, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.28, 10]} />
        <meshStandardMaterial color="#3d4352" metalness={0.5} roughness={0.5} />
      </mesh>
    </group>
  );
};

const SCREEN_DISTANCE = 300;

/**
 * A full-screen shader pinned to the camera (the site's TON 618 and
 * Singularity, reused). setUniforms(u, game, size) returns the opacity.
 */
const ScreenShader = ({ gameRef, fragmentShader, extra, setUniforms }) => {
  const { camera, size } = useThree();
  const mesh = useRef();
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uResolution: { value: [1, 1] }, uOpacity: { value: 0 }, ...extra() },
      }),
    [fragmentShader, extra]
  );
  useDisposeAll(useMemo(() => [material], [material]));
  const aspect = size.width / Math.max(1, size.height);
  useFrame((_, dt) => {
    if (!mesh.current) return;
    const u = material.uniforms;
    const opacity = setUniforms(u, gameRef.current, size);
    mesh.current.visible = opacity > 0.001;
    if (!mesh.current.visible) return;
    u.uOpacity.value = opacity;
    u.uTime.value += dt;
    u.uResolution.value = [size.width * SCREEN_MARGIN, size.height * SCREEN_MARGIN];
    pinToCamera(mesh.current, camera, SCREEN_DISTANCE);
  });
  return (
    <mesh ref={mesh} material={material} visible={false} renderOrder={-9} frustumCulled={false}>
      <planeGeometry args={viewSize(SCREEN_DISTANCE, aspect)} />
    </mesh>
  );
};

const BH_EXTRA = () => ({ uCenter: { value: [0, 0] }, uRadius: { value: 10 }, uPush: { value: 1 }, uDetail: { value: 1 } });
const SING_EXTRA = () => ({ uCenter: { value: [0, 0] }, uSize: { value: 100 } });

/** TON 618 on the horizon, growing until it fills the screen at the end of the last chapter. */
const blackHoleUniforms = (narrow) => (u, g, size) => {
  const b = g.backdrop;
  if (!b || b.kind !== 'blackhole' || g.phase === 'won') return 0;
  // Grows over its own window (from the Whirlpool on): a speck at first,
  // filling the screen only as we arrive.
  const end = b.arrive ?? g.chapters[g.chapter].rules.duration;
  const p = Math.min(1, Math.max(0, (g.t - b.t) / Math.max(1, end - b.t)));
  const base = Math.min(size.width, size.height) * (narrow ? 0.04 : 0.035);
  const w = size.width * SCREEN_MARGIN;
  const h = size.height * SCREEN_MARGIN;
  u.uCenter.value = [w / 2, h * 0.64];
  u.uRadius.value = base * (1 + 2 * p + 24 * p ** 4);
  u.uPush.value = 1 + p;
  u.uDetail.value = narrow ? 0 : 1;
  return Math.min(1, (g.t - b.t) / 2.5);
};

/** The Singularity after the flash: the end screen's backdrop, as on the site. */
const singularityUniforms = (u, g, size) => {
  if (g.phase !== 'won') return 0;
  const w = size.width * SCREEN_MARGIN;
  const h = size.height * SCREEN_MARGIN;
  u.uCenter.value = [w / 2, h * 0.62];
  u.uSize.value = Math.min(w, h) * 0.16;
  return 1;
};

const Landmarks = ({ gameRef, sky, narrow }) => {
  const bh = useMemo(() => blackHoleUniforms(narrow), [narrow]);
  return (
    <>
      <ScreenShader gameRef={gameRef} fragmentShader={BLACK_HOLE_FRAG} extra={BH_EXTRA} setUniforms={bh} />
      <ScreenShader gameRef={gameRef} fragmentShader={SINGULARITY_FRAG} extra={SING_EXTRA} setUniforms={singularityUniforms} />
      <DistantGalaxies sky={sky} />
      <BackdropGalaxy gameRef={gameRef} />
      <PassingGalaxies gameRef={gameRef} />
      <Planets gameRef={gameRef} />
      <Voyager gameRef={gameRef} />
    </>
  );
};

export default Landmarks;
