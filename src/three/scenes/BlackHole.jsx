import { useThree } from '@react-three/fiber';
import FRAG from '../shaders/blackHole.frag?raw';
import { useJourney, useJourneyFlags } from '../hooks/useJourneyProgress';
import { blackHoleUniforms, endingWeights } from '../lib/blackHole';
import { stopProgress } from '../lib/progress';
import ShaderPlane from './ShaderPlane';

const UNIFORMS = () => ({
  uCenter: { value: [0, 0] },
  uRadius: { value: 100 },
  uPush: { value: 1 },
  uDetail: { value: 1 },
});

/**
 * The black hole at Certificates (plan Phase 6), modelled on TON 618.
 * Rendered live (no photograph of it exists): the stop's caption card says
 * so and links a source. All values come from
 * blackHoleUniforms / endingWeights (pure).
 */
const BlackHole = () => {
  const journey = useJourney();
  const { tier } = useJourneyFlags();
  const size = useThree((s) => s.size);
  const { scale } = blackHoleUniforms(0, size, tier);

  const onFrame = (u) => {
    const p = journey.current;
    const v = blackHoleUniforms(stopProgress(p, 'certificates'), size, tier);
    u.uCenter.value = v.center;
    u.uRadius.value = v.radius;
    u.uPush.value = v.push;
    u.uDetail.value = v.detail;
    return endingWeights(p).blackHole;
  };

  return <ShaderPlane name="black-hole" fragmentShader={FRAG} uniforms={UNIFORMS} z={-10} scale={scale} onFrame={onFrame} />;
};

export default BlackHole;
