import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useJourney } from '../hooks/useJourneyProgress';
import { activeLayers } from '../lib/layers';
import Starfield from './Starfield';
import JwstBackdrop from './JwstBackdrop';
import EarthScene from './EarthScene';
import RocketRig from '../rocket/RocketRig';

/**
 * Mounts only the scene layers near the current stop (activeLayers). The
 * layer set changes a handful of times per journey, so it is React state;
 * progress itself stays in a ref. The black hole and the Singularity are
 * still drawn by the DOM until Phase 6.
 */
const SceneDirector = () => {
  const journey = useJourney();
  const [layers, setLayers] = useState(() => activeLayers(journey.current));
  const key = useRef(layers.join());

  useFrame(() => {
    const next = activeLayers(journey.current);
    const k = next.join();
    if (k !== key.current) {
      key.current = k;
      setLayers(next);
    }
  });

  return (
    <>
      {layers.includes('earth') && <EarthScene />}
      <Starfield />
      {layers.includes('jwst') && <JwstBackdrop />}
      <RocketRig />
    </>
  );
};

export default SceneDirector;
