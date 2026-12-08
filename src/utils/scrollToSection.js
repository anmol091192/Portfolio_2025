/**
 * The one way the app moves the visitor to a section: the mission rail,
 * "Scroll to ignite", "Relaunch from Earth" and the initial landing all use
 * it, so they agree on where a section "is".
 *
 * A section may mark the element to land on with `data-landing` (Home is two
 * screens tall and the visitor lands on the launch pad at its bottom, not on
 * its top). Any element id works, not only section ids.
 *
 * Native smooth scrollTo is used by default. "Scroll to ignite" passes a
 * `duration` instead: native smooth scrolling covers a screen in a few
 * hundred ms, which skips the whole take-off, so the launch is a timed tween
 * that starts slowly and builds speed like a rocket. Any wheel, touch, key or
 * pointer press hands control back to the visitor. Reduced motion (or
 * `instant`) always jumps without animation.
 */

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** The element to land on for an id, or null when the id isn't in the DOM. */
export const landingElement = (id) => {
  const el = document.getElementById(id);
  if (!el) return null;
  return el.querySelector(':scope > [data-landing], :scope [data-landing]') || el;
};

/** Document-relative top of the landing element for an id, or null. */
export const landingTop = (id) => {
  const el = landingElement(id);
  if (!el) return null;
  return Math.round(el.getBoundingClientRect().top + window.scrollY);
};

/** Slow off the pad, building speed, then easing into place (easeInOutQuart). */
export const launchEase = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

const TAKEOVER_EVENTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
let stopTween = null;

const tweenTo = (top, duration) => {
  const from = window.scrollY;
  const start = performance.now();
  let raf = 0;
  const stop = () => {
    cancelAnimationFrame(raf);
    TAKEOVER_EVENTS.forEach((type) => window.removeEventListener(type, stop));
    if (stopTween === stop) stopTween = null;
  };
  const frame = () => {
    const t = Math.min(1, (performance.now() - start) / duration);
    window.scrollTo({ top: Math.round(from + (top - from) * launchEase(t)), left: 0, behavior: 'instant' });
    if (t < 1) raf = requestAnimationFrame(frame);
    else stop();
  };
  TAKEOVER_EVENTS.forEach((type) => window.addEventListener(type, stop, { passive: true }));
  stopTween = stop;
  raf = requestAnimationFrame(frame);
};

/**
 * Scroll to the landing point of `id`. Returns the target top, or null when
 * the id isn't in the DOM (nothing happens). With `duration` (ms) the scroll
 * is a timed launch tween rather than native smooth scrolling.
 */
export const scrollToSection = (id, { instant = false, duration = 0 } = {}) => {
  const top = landingTop(id);
  if (top === null) return null;
  stopTween?.();
  const jump = instant || prefersReducedMotion();
  if (duration > 0 && !jump) tweenTo(top, duration);
  else window.scrollTo({ top, left: 0, behavior: jump ? 'auto' : 'smooth' });
  return top;
};

export default scrollToSection;
