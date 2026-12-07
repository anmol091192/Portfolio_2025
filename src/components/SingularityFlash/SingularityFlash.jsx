import { useEffect, useRef, useState } from 'react';
import useJourneyReading from '../../hooks/useJourneyReading';
import { FLASH_MS, FLASH_START, flashStep, flashZone } from '../../journey/flash';
import { prefersReducedMotion } from '../../utils/scrollToSection';

/**
 * The white flash between the black hole and the Singularity (plan Phase 6):
 * a full-screen layer that blinks white and fades out over ~300 ms as the
 * visitor crosses into Contact, once per forward entry (flashStep). It never
 * takes clicks or focus, so the contact form works whether or not it has
 * played. Only with the WebGL ending; never with reduced motion (then
 * nothing is rendered at all).
 */
const SingularityFlash = () => {
  const [reduced] = useState(prefersReducedMotion);
  const zone = useJourneyReading(flashZone);
  const el = useRef(null);
  const machine = useRef(FLASH_START);

  useEffect(() => {
    const { state, fire } = flashStep(machine.current, zone, { reducedMotion: reduced });
    machine.current = state;
    const node = el.current;
    if (!fire || !node || document.documentElement.dataset.webgl !== 'on') return;
    node.dataset.count = String(Number(node.dataset.count || 0) + 1);
    node.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: FLASH_MS, easing: 'ease-out' });
  }, [zone, reduced]);

  if (reduced) return null;
  return <div ref={el} className="singularity-flash" aria-hidden="true" data-flash />;
};

export default SingularityFlash;
