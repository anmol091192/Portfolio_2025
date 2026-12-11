import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { SRGBColorSpace, TextureLoader } from 'three';
import { getPersonalInfo } from '../../data/usePortfolioData';
import { useJourney, useJourneyFlags } from '../hooks/useJourneyProgress';
import { pullAnchor } from '../lib/blackHole';
import { flameAt } from '../lib/flame';
import { damp } from '../lib/progress';
import { anchorAt, DESKTOP_MIN_WIDTH, idleMotion, rocketKeyframes, rocketScreenBox, screenToWorld, worldHeight } from '../lib/placement';
import Rocket from './Rocket';
import Flame from './Flame';
import { MODEL_OFFSET, MODEL_SCALE, NOZZLE_Y } from './rocketProfile';
import { placeHitArea } from '../../game/launcher';

const DEG = Math.PI / 180;

/**
 * Places AK-01 every frame: the anchor for the current progress
 * (placement.js), turned into world space at the rocket's depth, plus a
 * gentle bob and yaw (still under ?freeze) and, on the high tier, a small
 * tilt toward the pointer. Desktop only: below 1024px the layout stacks
 * and the static SVG rocket scrolls with the content instead, so a fixed
 * rocket never sits behind a column of text.
 */
// Module-level so the photo effect's dependency is stable: an inline default
// was a new function each render, and every load re-rendered and reloaded.
const loader = new TextureLoader();
const defaultLoad = (src, onLoad) => loader.load(src, onLoad);

const RocketRig = ({ loadTexture = defaultLoad }) => {
  const journey = useJourney();
  const { freeze, debug, tier } = useJourneyFlags();
  const { camera, size, invalidate } = useThree();
  const frames = useMemo(() => rocketKeyframes(), []);
  const box = useRef();
  const yaw = useRef();
  const lights = useRef();
  const flame = useRef(flameAt(0));
  const time = useRef(0);
  const pointer = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const [photo, setPhoto] = useState(null);
  const desktop = size.width >= DESKTOP_MIN_WIDTH;

  useEffect(() => {
    if (!desktop) return undefined;
    let texture = null;
    let alive = true;
    texture = loadTexture(getPersonalInfo().profileImage, (t) => {
      t.colorSpace = SRGBColorSpace;
      if (alive) setPhoto(t);
      invalidate();
    });
    return () => {
      alive = false;
      texture?.dispose?.();
    };
  }, [desktop, loadTexture, invalidate]);

  useEffect(() => {
    if (tier !== 'high' || freeze) return undefined;
    const move = (e) => {
      pointer.current.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, [tier, freeze]);

  useEffect(() => {
    if (!desktop) placeHitArea(null);
    return () => placeHitArea(null);
  }, [desktop]);

  useFrame((_, dt) => {
    if (!desktop || document.hidden || !box.current) return;
    if (!freeze) time.current += dt;
    const t = time.current;
    // The ending pulls the rocket into the black hole, then the light.
    const a = pullAnchor(anchorAt(journey.current, frames), journey.current);
    const D = camera.position.z; // the rocket lives on the z = 0 plane
    const H = worldHeight(camera.fov, D);
    const { wx, wy } = screenToWorld(a, size.width / size.height, camera.fov, D);
    // Bolted to the pad until ignition: no bob, sway, spin or tilt there.
    const m = idleMotion(journey.current);
    const bob = Math.sin(t * 1.4) * 0.004 * H * m;
    box.current.position.set(wx, wy + bob, 0);
    box.current.scale.set(a.h * H, a.h * H * a.stretch, a.h * H);
    if (lights.current) lights.current.children.forEach((l) => (l.intensity = l.userData.base * (1 - a.dim)));

    const ptr = pointer.current;
    ptr.x = damp(ptr.x, ptr.tx, 3, dt);
    ptr.y = damp(ptr.y, ptr.ty, 3, dt);
    box.current.rotation.z = -a.roll * DEG + (Math.sin(t * 0.9) * 0.012 - ptr.x * 0.04) * m;
    if (yaw.current) {
      yaw.current.rotation.y = (Math.sin(t * 0.6) * 0.12 + ptr.x * 0.15) * m;
      yaw.current.rotation.x = ptr.y * 0.08 * m;
    }
    flame.current = flameAt(journey.current);
    const screenBox = rocketScreenBox({ ...a, h: a.h * a.stretch }, size);
    // The invisible button over the rocket that opens the game; hidden once
    // the rocket fades into the black hole.
    placeHitArea(a.dim > 0.5 ? null : screenBox);
    if (debug) document.documentElement.dataset.rocketBox = JSON.stringify(screenBox);
    // Idle bob and flame flicker are continuous; frozen frames are not.
    if (!freeze) invalidate();
  });

  if (!desktop) return null;
  return (
    <group ref={box} name="rocket-rig">
      <group ref={lights}>
        <ambientLight intensity={1.1} userData={{ base: 1.1 }} />
        <directionalLight position={[-3, 4, 5]} intensity={2.6} userData={{ base: 2.6 }} />
        <directionalLight position={[4, -2, 2]} intensity={0.9} userData={{ base: 0.9 }} color="#4da6ff" />
      </group>
      <group ref={yaw}>
        <group scale={MODEL_SCALE} position={[0, MODEL_OFFSET, 0]}>
          <Rocket photo={photo} />
        </group>
      </group>
      <group position={[0, NOZZLE_Y, 0]}>
        <Flame state={flame} time={time} />
      </group>
    </group>
  );
};

export default RocketRig;
