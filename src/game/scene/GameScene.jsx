import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  WebGLRenderTarget,
} from 'three';
import { getPersonalInfo } from '../../data/usePortfolioData';
import Rocket from '../../three/rocket/Rocket';
import Flame from '../../three/rocket/Flame';
import { FLAMES } from '../../three/lib/flame';
import { MODEL_OFFSET, MODEL_SCALE, NOZZLE_Y } from '../../three/rocket/rocketProfile';
import { mulberry32 } from '../../three/lib/stars';
import { CAMERA, cameraAt, MAX_SPEED, playArea, ROCKET_BOX } from '../lib/flight';
import { speedOf, update } from '../lib/game';
import { skyAt } from '../lib/sky';
import { QUAD_VERT, SKY_FRAG, WARP_FRAG, WARP_VERT } from './shaders';
import Hazards from './Hazards';
import Landmarks from './Landmarks';
import { pinToCamera, viewSize } from './view';

const DEG = Math.PI / 180;
const SKY_DISTANCE = 330;
const CRUISE = 8; // star speed on the start screen

/** The sky each frame: the current chapter's look, blended in from the last one. */
export const useSky = (gameRef) => {
  const sky = useRef(null);
  useFrame(() => {
    const g = gameRef.current;
    const ids = g.chapters.map((c) => c.id);
    sky.current = skyAt(ids, g.chapter, g.t, g.phase === 'won');
  }, -2);
  return sky;
};

const SLOW_FRAME = 1 / 40;

/**
 * Steps the game (first in every frame) and reports to the DOM. Also
 * watches the frame rate: if frames stay slow, it lowers the resolution
 * (down to 1 device pixel per CSS pixel) so the game stays playable.
 */
const Stepper = ({ gameRef, getInput, onEvents, onHud }) => {
  const { size } = useThree();
  const setDpr = useThree((s) => s.setDpr);
  const dpr = useThree((s) => s.viewport.dpr);
  const since = useRef(0);
  const frames = useRef({ n: 0, total: 0 });
  useEffect(() => {
    if (gameRef.current) gameRef.current.area = playArea(size.width / Math.max(1, size.height));
  }, [size, gameRef]);
  useFrame((_, dt) => {
    const g = gameRef.current;
    const f = frames.current;
    f.n += 1;
    f.total += Math.min(dt, 0.2);
    if (f.n === 90) {
      if (f.total / f.n > SLOW_FRAME && dpr > 1) setDpr(Math.max(1, dpr - 0.25));
      f.n = 0;
      f.total = 0;
    }
    const events = update(g, dt, getInput());
    if (events.length) onEvents(events);
    since.current += dt;
    if (since.current > 0.1 || events.length) {
      since.current = 0;
      onHud(g);
    }
  }, -3);
  return null;
};

/** Follows the rocket a little, shakes on a hit (not with reduced motion). */
const CameraRig = ({ gameRef, reduced, shake }) => {
  const { camera } = useThree();
  useFrame((_, dt) => {
    const g = gameRef.current;
    const target = cameraAt(g.rocket);
    const a = 1 - Math.exp(-6 * dt);
    camera.position.x += (target.x - camera.position.x) * a;
    camera.position.y += (target.y - camera.position.y) * a;
    camera.position.z = CAMERA.z;
    camera.rotation.set(CAMERA.pitch * DEG, 0, -g.rocket.vx * 0.004);
    if (!reduced && shake.current > 0) {
      shake.current = Math.max(0, shake.current - dt);
      const s = shake.current * 0.6;
      camera.position.x += (Math.random() - 0.5) * s;
      camera.position.y += (Math.random() - 0.5) * s;
    }
  }, -1);
  return null;
};

/**
 * The sky backdrop, pinned to the camera so it never shows an edge. Its
 * clouds are soft, so the shader draws into a quarter-size target and the
 * plane shows that: a sixteenth of the pixel work.
 */
const Sky = ({ gameRef, sky }) => {
  const mesh = useRef();
  const { camera, size, gl } = useThree();
  const parts = useMemo(() => {
    const material = new ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: SKY_FRAG,
      depthWrite: false,
      uniforms: {
        uTop: { value: new Color() },
        uBottom: { value: new Color() },
        uHaze: { value: new Color() },
        uHazeAmount: { value: 0 },
        uBand: { value: 0 },
        uTime: { value: 0 },
        uAspect: { value: 1 },
      },
    });
    const scene = new Scene();
    const quad = new Mesh(new PlaneGeometry(2, 2), material);
    quad.position.z = -0.5;
    scene.add(quad);
    const target = new WebGLRenderTarget(4, 4);
    const display = new MeshBasicMaterial({ map: target.texture, depthWrite: false, toneMapped: false });
    return { material, scene, quad, target, display, camera: new OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  }, []);
  useEffect(
    () => () => {
      parts.material.dispose();
      parts.quad.geometry.dispose();
      parts.target.dispose();
      parts.display.dispose();
    },
    [parts]
  );
  const aspect = size.width / Math.max(1, size.height);

  useFrame((_, dt) => {
    const s = sky.current;
    if (!s || !mesh.current) return;
    const u = parts.material.uniforms;
    u.uTop.value.setRGB(...s.top);
    u.uBottom.value.setRGB(...s.bottom);
    u.uHaze.value.setRGB(...s.haze);
    u.uHazeAmount.value = s.hazeAmount;
    u.uBand.value = s.band;
    u.uTime.value += dt * (gameRef.current.phase === 'playing' ? 1 : 0.4);
    u.uAspect.value = aspect;
    const w = Math.max(16, Math.round(size.width / 4));
    const h = Math.max(16, Math.round(size.height / 4));
    if (parts.target.width !== w || parts.target.height !== h) parts.target.setSize(w, h);
    const previous = gl.getRenderTarget();
    gl.setRenderTarget(parts.target);
    gl.render(parts.scene, parts.camera);
    gl.setRenderTarget(previous);
    pinToCamera(mesh.current, camera, SKY_DISTANCE);
  });

  return (
    <mesh ref={mesh} renderOrder={-10} material={parts.display} frustumCulled={false}>
      <planeGeometry args={viewSize(SKY_DISTANCE, aspect)} />
    </mesh>
  );
};

/** Stars rushing past; their speed is the game's speed. */
const Warp = ({ gameRef, sky, count }) => {
  const { gl } = useThree();
  const geometry = useMemo(() => {
    const rng = mulberry32(42);
    const pos = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      // Keep a clear tube down the middle so no star flies through the rocket.
      const a = rng() * Math.PI * 2;
      const r = 6 + rng() * 70;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r * 0.7;
      pos[i * 3 + 2] = -300 + rng() * 310;
      sizes[i] = 0.8 + rng() * rng() * 2.6;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aSize', new BufferAttribute(sizes, 1));
    return g;
  }, [count]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: WARP_VERT,
        fragmentShader: WARP_FRAG,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uTravel: { value: 0 }, uPixelRatio: { value: 1 }, uColor: { value: new Color(1, 1, 1) } },
      }),
    []
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );
  useFrame((_, dt) => {
    const g = gameRef.current;
    const speed = g.phase === 'playing' ? speedOf(g) : g.phase === 'paused' || g.phase === 'lost' ? 0 : CRUISE;
    material.uniforms.uTravel.value = (material.uniforms.uTravel.value + speed * dt) % 310;
    material.uniforms.uPixelRatio.value = gl.getPixelRatio();
    if (sky.current) material.uniforms.uColor.value.setRGB(...sky.current.stars);
  });
  return <points geometry={geometry} material={material} frustumCulled={false} />;
};

const loader = new TextureLoader();

/** AK-01: the site's own rocket, flying nose-first into the screen. */
const Player = ({ gameRef, reduced }) => {
  const root = useRef();
  const bank = useRef();
  const [photo, setPhoto] = useState(null);
  const flame = useRef({ ...FLAMES.deep, length: 0.42, width: 0.075, intensity: 1.3 });
  const time = useRef(0);

  useEffect(() => {
    let alive = true;
    const t = loader.load(getPersonalInfo().profileImage, (tex) => {
      tex.colorSpace = SRGBColorSpace;
      if (alive) setPhoto(tex);
    });
    return () => {
      alive = false;
      t.dispose();
    };
  }, []);

  useFrame((_, dt) => {
    const g = gameRef.current;
    time.current += dt;
    if (!root.current) return;
    const { x, y, vx, vy } = g.rocket;
    const k = g.area.k;
    root.current.position.set(x, y, 0);
    root.current.scale.setScalar(ROCKET_BOX.height * k);
    bank.current.rotation.z = -(vx / MAX_SPEED) * 0.55;
    bank.current.rotation.x = (vy / MAX_SPEED) * 0.25;
    // Blink while the shield recovers (slower with reduced motion).
    const rate = reduced ? 4 : 10;
    root.current.visible = g.invulnerable === 0 || Math.floor(time.current * rate) % 2 === 0;
    flame.current.length = g.phase === 'playing' ? 0.42 + Math.sin(time.current * 3) * 0.03 : 0.3;
  });

  return (
    <group ref={root} name="player">
      <group ref={bank}>
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <group scale={MODEL_SCALE} position={[0, MODEL_OFFSET, 0]}>
            <Rocket photo={photo} />
          </group>
          <group position={[0, NOZZLE_Y, 0]}>
            <Flame state={flame} time={time} />
          </group>
        </group>
      </group>
    </group>
  );
};

/**
 * The whole scene. gameRef holds the game state (lib/game.js), which only
 * the Stepper changes; everything else reads it each frame.
 */
/**
 * Compiles every shader while the start screen is up. Landmarks are
 * mounted hidden and only compile when first shown, which stalls the
 * flight for a moment (seconds on a slow phone). compileAsync uses
 * KHR_parallel_shader_compile where the GPU has it, so the intro stays
 * responsive; programs are created synchronously, so visibility is
 * restored straight after the call.
 */
const Warmup = () => {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    const hidden = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    let pending;
    try {
      // compileAsync warns where the extension is missing (Firefox, SwiftShader).
      const parallel = gl.compileAsync && gl.extensions.has('KHR_parallel_shader_compile');
      pending = parallel ? gl.compileAsync(scene, camera) : gl.compile(scene, camera);
    } catch {
      // A shader that fails here fails at first use too, where GameBoundary catches it.
    }
    hidden.forEach((o) => {
      o.visible = false;
    });
    Promise.resolve(pending).catch(() => {});
  }, [gl, scene, camera]);
  return null;
};

const GameScene = ({ gameRef, getInput, onEvents, onHud, reduced, shake, narrow }) => {
  const sky = useSky(gameRef);
  return (
    <>
      <Stepper gameRef={gameRef} getInput={getInput} onEvents={onEvents} onHud={onHud} />
      <CameraRig gameRef={gameRef} reduced={reduced} shake={shake} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[-4, 5, 4]} intensity={2.4} color="#fff3e2" />
      <directionalLight position={[3, -2, -4]} intensity={1.1} color="#4da6ff" />
      <Sky gameRef={gameRef} sky={sky} />
      <Landmarks gameRef={gameRef} sky={sky} narrow={narrow} />
      <Warp gameRef={gameRef} sky={sky} count={narrow ? 700 : 1400} />
      <Hazards gameRef={gameRef} sky={sky} reduced={reduced} />
      <Player gameRef={gameRef} reduced={reduced} />
      <Warmup />
    </>
  );
};

export default GameScene;
