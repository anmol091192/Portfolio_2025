import { JOURNEY } from './config';

/**
 * Reads the document-relative box of every journey section from the DOM,
 * plus Home's landing point (the launch pad). This is the only DOM read
 * behind journey progress; the maths that uses it is pure
 * (src/three/lib/progress.js).
 */
export const measureLayout = (journey = JOURNEY) =>
  journey
    .map((stop) => {
      const el = document.getElementById(stop.id);
      if (!el) return null;
      const box = el.getBoundingClientRect();
      const entry = { id: stop.id, top: box.top + window.scrollY, height: box.height };
      const landing = el.querySelector('[data-landing]');
      if (landing) entry.landingTop = landing.getBoundingClientRect().top + window.scrollY;
      return entry;
    })
    .filter(Boolean);
