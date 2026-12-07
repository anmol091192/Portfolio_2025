// File: src/hooks/useScrollProgress.js
/**
 * Shared, ref-counted scroll-listener singleton.
 *
 * The app registers exactly one native `scroll` listener and fans the event
 * out to every subscriber from a single requestAnimationFrame-throttled
 * callback. Anything that reacts to scroll (the journey progress in Phase 3
 * onwards) subscribes here instead of adding its own window listener.
 */
const subscribers = new Set();
let rafId = null;
let isListening = false;

const notifySubscribers = () => {
  rafId = null;
  subscribers.forEach((callback) => callback());
};

const handleWindowScroll = () => {
  // rAF-throttle: only ever have one pending frame at a time.
  if (rafId === null) {
    rafId = requestAnimationFrame(notifySubscribers);
  }
};

const subscribe = (callback) => {
  subscribers.add(callback);

  if (!isListening) {
    window.addEventListener('scroll', handleWindowScroll);
    isListening = true;
  }

  return () => {
    subscribers.delete(callback);

    if (subscribers.size === 0 && isListening) {
      window.removeEventListener('scroll', handleWindowScroll);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      isListening = false;
    }
  };
};

export { subscribe };
