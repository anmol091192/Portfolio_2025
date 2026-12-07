import { useThree } from '@react-three/fiber';
import FRAG from '../shaders/singularity.frag?raw';
import { useJourney, useJourneyFlags } from '../hooks/useJourneyProgress';
import { endingWeights, singularityUniforms } from '../lib/blackHole';
import ShaderPlane from './ShaderPlane';

const UNIFORMS = () => ({ uCenter: { value: [0, 0] }, uSize: { value: 100 } });

/**
 * The Singularity at Contact (plan Phase 6), in front of the black hole: it
 * takes over in the last tenth of Certificates, and the DOM flash
 * (SingularityFlash) covers the swap.
 */
const Singularity = () => {
  const journey = useJourney();
  const { tier } = useJourneyFlags();
  const size = useThree((s) => s.size);
  const { scale } = singularityUniforms(size, tier);

  const onFrame = (u) => {
    const v = singularityUniforms(size, tier);
    u.uCenter.value = v.center;
    u.uSize.value = v.size;
    return endingWeights(journey.current).singularity;
  };

  return <ShaderPlane name="singularity" fragmentShader={FRAG} uniforms={UNIFORMS} z={-9} scale={scale} onFrame={onFrame} />;
};

export default Singularity;
