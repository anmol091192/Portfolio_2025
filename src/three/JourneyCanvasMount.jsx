import { Component, Suspense, lazy, useEffect, useState } from 'react';
import { canRunJourney, setWebglState } from './env';

// three.js and the scenes live in this lazy chunk; the main bundle only
// carries this small mount.
const JourneyCanvas = lazy(() => import('./JourneyCanvas'));

/**
 * Mounts after first paint, so three.js never competes with the page's
 * first render (LCP). requestIdleCallback where it exists (not Safari),
 * otherwise a short timeout. Returns a cancel function.
 */
const afterFirstPaint = (cb) => {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(cb, { timeout: 1500 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(cb, 300);
  return () => clearTimeout(id);
};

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

const JourneyCanvasMount = ({ schedule = afterFirstPaint, Canvas = JourneyCanvas }) => {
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
