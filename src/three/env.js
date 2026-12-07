import { prefersReducedMotion } from '../utils/scrollToSection';

/**
 * Synchronous capability checks, so the first render is already right (plan
 * §4 rule 4: a past bug read reduced motion in an effect and was wrong on
 * first paint). The probe canvas is simply dropped: calling loseContext()
 * on it makes Firefox log "WebGL context was lost" on every page load.
 */
export const webglSupported = () => {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
};

/** The 3D journey runs only with WebGL and without reduced motion. */
export const canRunJourney = () => !prefersReducedMotion() && webglSupported();

/** `<html data-webgl>`: CSS swaps static scenery for the canvas on "on". */
export const setWebglState = (state) => {
  document.documentElement.dataset.webgl = state;
};
