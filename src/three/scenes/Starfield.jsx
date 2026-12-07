import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useJourney, useRenderSettings } from '../hooks/useJourneyProgress';
import { starPositions, visibleStars } from '../lib/stars';

/**
 * Three star slabs at different depths. The camera stays put and the slabs
 * slide down as the journey climbs, so nearer stars move faster (parallax).
 * Sizes are in pixels (no attenuation) so stars stay crisp at any depth.
 */
export const LAYERS = [
  { seed: 11, depth: -20, count: 500, size: 2.2, opacity: 0.95 },
  { seed: 23, depth: -50, count: 900, size: 1.6, opacity: 0.8 },
  { seed: 37, depth: -90, count: 1400, size: 1.1, opacity: 0.65 },
];
const TRAVEL = 60; // world units the slabs slide over the whole journey

const StarLayer = ({ layer, scale }) => {
  const journey = useJourney();
  const group = useRef();
  const geometry = useRef();
  const count = Math.round(layer.count * scale);
  const positions = useMemo(
    () => new Float32Array(starPositions(count, layer.seed, layer.depth, { spread: 120, height: 1.5 })),
    [count, layer.seed, layer.depth]
  );

  useFrame(() => {
    const p = journey.current;
    if (group.current) group.current.position.y = -p * TRAVEL;
    geometry.current?.setDrawRange(0, visibleStars(count, p));
  });

  return (
    <group ref={group}>
      <points>
        <bufferGeometry ref={geometry}>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={layer.size}
          sizeAttenuation={false}
          color="#ffffff"
          transparent
          opacity={layer.opacity}
          depthWrite={false}
        />
      </points>
    </group>
  );
};

const Starfield = () => {
  const scale = useRenderSettings().particleScale ?? 1;
  return (
    <group name="starfield">
      {LAYERS.map((layer) => (
        <StarLayer key={layer.seed} layer={layer} scale={scale} />
      ))}
    </group>
  );
};

export default Starfield;
