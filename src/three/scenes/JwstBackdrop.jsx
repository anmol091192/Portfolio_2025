import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { SRGBColorSpace, TextureLoader } from 'three';
import { JOURNEY } from '../../journey/config';
import { progressToStop } from '../../journey/ranges';
import GALLERY from '../../data/spaceGallery.json';
import { useJourney } from '../hooks/useJourneyProgress';
import { coverUv } from '../lib/cover';
import { crossfadeWeight, stopProgress } from '../lib/progress';

const DISTANCE = 150; // far behind the stars
const DOLLY = 0.06; // extra zoom across a stop: the photo keeps drifting

/** The photo a stop shows right now, as the DOM chose it (data-src). */
const domImageFor = (id) => document.querySelector(`#${id} [data-backdrop='jwst']`)?.dataset.src || null;

const loader = new TextureLoader();
const defaultLoad = (src, onLoad, onError) => loader.load(src, onLoad, undefined, onError);

// Frame the photo on the same focal point as the static <img>.
const focalFor = (src) => GALLERY.images.find((img) => img.src === src)?.focal;

/**
 * One textured plane per visible photo: the current stop's, plus the next
 * stop's fading in over the last quarter of the stop. Textures for the
 * previous, current and next stops are kept; anything further away is
 * disposed (plan Phase 3 item 5).
 */
const JwstBackdrop = ({ journeyStops = JOURNEY, readImage = domImageFor, loadTexture = defaultLoad }) => {
  const journey = useJourney();
  const { camera, size, invalidate } = useThree();
  const cache = useRef(new Map()); // src -> texture (or 'loading')
  const planeA = useRef();
  const planeB = useRef();
  const failed = useRef(new Set());

  const height = useMemo(() => 2 * DISTANCE * Math.tan(((camera.fov ?? 50) * Math.PI) / 360), [camera.fov]);
  const width = height * (size.width / Math.max(1, size.height));

  const ensure = (src) => {
    if (!src || cache.current.has(src) || failed.current.has(src)) return;
    cache.current.set(src, 'loading');
    loadTexture(
      src,
      (texture) => {
        texture.colorSpace = SRGBColorSpace;
        if (cache.current.get(src) === 'loading') cache.current.set(src, texture);
        else texture.dispose(); // unmounted or evicted while loading
        invalidate();
      },
      () => {
        cache.current.delete(src);
        failed.current.add(src);
        console.warn(`[journey] could not load ${src}; that stop keeps its static photo.`);
      }
    );
  };

  const apply = (mesh, src, opacity, zoom) => {
    if (!mesh) return;
    const texture = src ? cache.current.get(src) : null;
    if (!texture || texture === 'loading' || opacity <= 0.001) {
      mesh.visible = false;
      return;
    }
    const mat = mesh.material;
    if (mat.map !== texture) {
      mat.map = texture;
      mat.needsUpdate = true;
    }
    const img = texture.image;
    const { repeat, offset } = coverUv(width / height, img.width / img.height, focalFor(src), zoom);
    texture.repeat.set(repeat[0], repeat[1]);
    texture.offset.set(offset[0], offset[1]);
    mat.opacity = opacity;
    mesh.visible = true;
  };

  useFrame(() => {
    const p = journey.current;
    const stop = progressToStop(p, journeyStops);
    const i = journeyStops.indexOf(stop);
    const next = journeyStops[i + 1];
    const prev = journeyStops[i - 1];
    const srcOf = (s) => (s && s.scene === 'jwst' ? readImage(s.id) : null);
    const cur = srcOf(stop);
    const nxt = srcOf(next);

    const keep = new Set([srcOf(prev), cur, nxt].filter(Boolean));
    keep.forEach(ensure);
    for (const [src, tex] of cache.current) {
      if (keep.has(src)) continue;
      if (tex !== 'loading') tex.dispose();
      cache.current.delete(src);
    }

    const t = stopProgress(p, stop.id, journeyStops);
    const w = nxt && nxt !== cur ? crossfadeWeight(t) : 0;
    apply(planeA.current, cur, 1, 1 + DOLLY * t);
    apply(planeB.current, nxt !== cur ? nxt : null, w, 1);
  });

  useEffect(() => {
    const textures = cache.current;
    return () => {
      for (const tex of textures.values()) if (tex !== 'loading') tex.dispose();
      textures.clear();
    };
  }, []);

  return (
    <group name="jwst-backdrop" position={[0, 0, 10 - DISTANCE]}>
      <mesh ref={planeA} visible={false} renderOrder={-10}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={planeB} visible={false} renderOrder={-9}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
};

export default JwstBackdrop;
