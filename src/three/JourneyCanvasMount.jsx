import { Component, Suspense, lazy, useEffect, useState } from 'react';
import afterLoad from '../utils/afterLoad';
import { canRunJourney, setWebglState } from './env';

// three.js and the scenes live in this lazy chunk; the main bundle only
// carries this small mount.
const JourneyCanvas = lazy(() => import('./JourneyCanvas'));

/**
 * Any failure inside the canvas (chunk load, context creation, a shader)
 * drops back to the static journey: one warning, no retry loop (plan §4
 * rule 10).
 */
export class CanvasBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    setWebglState('off');
    console.warn('[journey] 3D disabled, showing the static version:', error?.message || error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Mounts after load and idle (afterLoad): three.js never delays the hero. */
const JourneyCanvasMount = ({ schedule = afterLoad, Canvas = JourneyCanvas }) => {
  const [supported] = useState(canRunJourney);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!supported) {
      setWebglState('off');
      return undefined;
    }
    return schedule(() => setReady(true));
  }, [supported, schedule]);

  if (!supported || !ready) return null;
  return (
    <CanvasBoundary>
      <Suspense fallback={null}>
        <Canvas onReady={() => setWebglState('on')} />
      </Suspense>
    </CanvasBoundary>
  );
};

export default JourneyCanvasMount;
