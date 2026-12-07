import { useCallback, useRef, useState } from 'react';
import { fpsSampler, pickTier, tierSettings } from '../lib/quality';

const deviceSignals = () => ({
  cores: navigator.hardwareConcurrency,
  memory: navigator.deviceMemory,
  width: window.innerWidth,
});

/**
 * The render quality tier. Picked synchronously from the device on first
 * render; `reportFrame(dt)` feeds measured frame times, and a slow average
 * can only ever lower the tier (never flap back up mid-visit). `pinned`
 * (the ?tier= test hook) fixes it.
 */
const useQualityTier = (pinned = null) => {
  const [measuredTier, setTier] = useState(() => pickTier(deviceSignals()));
  const tier = pinned || measuredTier;
  const sampler = useRef(fpsSampler(90));
  const rank = { low: 0, medium: 1, high: 2 };

  const reportFrame = useCallback((dt) => {
    const fps = sampler.current.add(dt);
    if (fps === undefined) return;
    const measured = pickTier({ ...deviceSignals(), fps });
    setTier((current) => (rank[measured] < rank[current] ? measured : current));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rank is a constant table
  }, []);

  return { tier, settings: tierSettings(tier), reportFrame };
};

export default useQualityTier;
