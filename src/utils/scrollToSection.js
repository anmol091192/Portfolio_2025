/**
 * The one way the app moves the visitor to a section: the mission rail,
 * "Scroll to ignite", "Relaunch from Earth" and the initial landing all use
 * it, so they agree on where a section "is".
 *
 * A section may mark the element to land on with `data-landing` (Home is two
 * screens tall and the visitor lands on the launch pad at its bottom, not on
 * its top). Any element id works, not only section ids.
 *
 * Replaces AltitudeGauge's mobile rAF tween: native smooth scrollTo is
 * supported on every browser the site targets, and one code path means one
 * set of bugs. Reduced motion (or `instant`) jumps without animation.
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

/**
 * Scroll to the landing point of `id`. Returns the target top, or null when
 * the id isn't in the DOM (nothing happens).
 */
export const scrollToSection = (id, { instant = false } = {}) => {
  const top = landingTop(id);
  if (top === null) return null;
  const behavior = instant || prefersReducedMotion() ? 'auto' : 'smooth';
  window.scrollTo({ top, left: 0, behavior });
  return top;
};

export default scrollToSection;
