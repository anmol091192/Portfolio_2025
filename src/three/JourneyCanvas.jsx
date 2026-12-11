import { useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { JourneyProgressProvider } from './hooks/useJourneyProgress';
import useQualityTier from './quality/useQualityTier';
import { readTestHooks, TEST_HOOKS_ENABLED } from './lib/testHooks';
import { setWebglState } from './env';
import SceneDirector from './scenes/SceneDirector';
import { useGameOpen } from '../game/launcher';

/**
 * Test hook (dev and e2e builds only): counts drawn frames on
 * window.__journeyFrames, so e2e can prove a hidden tab draws nothing.
 */
const FrameCounter = () => {
  useFrame(() => {
    window.__journeyFrames = (window.__journeyFrames ?? 0) + 1;
  });
  return null;
};

/**
 * The one fixed, full-screen WebGL canvas behind the DOM (plan §3).
 *
 * frameloop="demand": a frame is drawn only when something asks for one
 * (scroll, a texture arriving, damping still settling), so an idle page
 * costs nothing and a hidden tab draws nothing.
 */
const JourneyCanvas = ({ onReady }) => {
  const hooks = useMemo(() => readTestHooks(window.location.search, TEST_HOOKS_ENABLED), []);
  const { tier, settings, reportFrame } = useQualityTier(hooks.tier);
  // While the game is open it owns the GPU: the journey draws nothing.
  const gameOpen = useGameOpen();

  return (
    <div className="journey-canvas" aria-hidden="true" data-tier={tier}>
      <Canvas
        frameloop={gameOpen ? 'never' : 'demand'}
        dpr={[1, 1.75]}
        flat
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0, 10], fov: 50, near: 0.1, far: 400 }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener(
            'webglcontextlost',
            () => {
              setWebglState('off');
              console.warn('[journey] WebGL context lost; showing the static version.');
            },
            { once: true }
          );
        }}
      >
        <JourneyProgressProvider
          freeze={hooks.freeze}
          debug={hooks.debug}
          tier={tier}
          settings={settings}
          reportFrame={hooks.freeze || hooks.tier ? undefined : reportFrame}
          onFirstFrame={onReady}
        >
          <SceneDirector />
          {TEST_HOOKS_ENABLED && <FrameCounter />}
        </JourneyProgressProvider>
      </Canvas>
    </div>
  );
};

export default JourneyCanvas;
