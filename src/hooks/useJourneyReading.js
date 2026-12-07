import { useEffect, useState } from 'react';
import { subscribe } from './useScrollProgress';
import { measureLayout } from '../journey/layout';
import { progressAt, stopSpans } from '../three/lib/progress';

/**
 * A value derived from journey progress, for DOM components (the canvas has
 * its own damped progress). `read(p)` maps progress to a value; React state
 * only changes when `same(prev, next)` says it did, so a scroll that
 * doesn't change the reading doesn't re-render. Layout is measured once and
 * again on resize, not on every scroll.
 */
const useJourneyReading = (read, same = Object.is) => {
  const [value, setValue] = useState(() => read(0));

  useEffect(() => {
    let vh = window.innerHeight;
    let spans = [];
    const update = () => {
      const next = read(progressAt(window.scrollY, vh, spans));
      setValue((prev) => (same(prev, next) ? prev : next));
    };
    const measure = () => {
      vh = window.innerHeight;
      spans = stopSpans(measureLayout(), vh);
      update();
    };
    measure();
    const unsubscribe = subscribe(update);
    window.addEventListener('resize', measure);
    const main = document.getElementById('main-content');
    const ro = main && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(main);
    return () => {
      unsubscribe();
      window.removeEventListener('resize', measure);
      ro?.disconnect();
    };
  }, [read, same]);

  return value;
};

export default useJourneyReading;
