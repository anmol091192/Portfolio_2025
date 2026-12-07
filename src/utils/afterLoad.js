/**
 * Runs `cb` once the page has loaded and the main thread is idle, so work
 * that isn't needed for the first screen (the three.js chunk, off-screen
 * photos) never competes with it. requestIdleCallback where it exists (not
 * Safari), otherwise a short timeout. Returns a cancel function.
 */
const afterLoad = (cb) => {
  let cancelIdle = () => {};
  const idle = () => {
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(cb, { timeout: 1500 });
      cancelIdle = () => window.cancelIdleCallback(id);
    } else {
      const id = setTimeout(cb, 300);
      cancelIdle = () => clearTimeout(id);
    }
  };
  if (document.readyState === 'complete') {
    idle();
    return () => cancelIdle();
  }
  window.addEventListener('load', idle, { once: true });
  return () => {
    window.removeEventListener('load', idle);
    cancelIdle();
  };
};

export default afterLoad;
