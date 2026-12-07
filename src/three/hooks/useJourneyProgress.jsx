import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { subscribe } from '../../hooks/useScrollProgress';
import { measureLayout } from '../../journey/layout';
import { damp, progressAt, stopSpans } from '../lib/progress';

/**
 * Journey progress for the 3D layer. `journey` is one mutable object, made
 * once and updated in effects and frame callbacks, not React state: it
 * changes every frame while scrolling, and re-rendering the scene graph
 * that often would cost more than the drawing. Scenes read
 * `journey.current` inside useFrame. `settings` (the quality tier) changes
 * rarely and is ordinary React data.
 */
const JourneyContext = createContext(null);

const DEFAULT_SETTINGS = { particleScale: 1 };

/** The mutable progress store; `update` is the only way it changes. */
export const createProgressStore = (p = 0) => {
  const store = {
    current: p,
    target: p,
    spans: [],
    vh: 0,
    update(fields) {
      Object.assign(store, fields);
    },
  };
  return store;
};

const useJourneyContext = () => {
  const ctx = useContext(JourneyContext);
  if (!ctx) throw new Error('useJourney must be used inside <JourneyProgressProvider>');
  return ctx;
};

/** The mutable progress object: { current, target } (0..1). */
export const useJourney = () => useJourneyContext().journey;

/** The quality tier's render settings. */
export const useRenderSettings = () => useJourneyContext().settings;

/** Test hooks and tier: { freeze, debug, tier }. */
export const useJourneyFlags = () => useJourneyContext().flags;

/** For scene tests: a provider with a fixed progress and no DOM reads. */
const STATIC_FLAGS = { freeze: true, debug: false, tier: 'medium' };
export const StaticJourney = ({ p = 0, settings = DEFAULT_SETTINGS, flags = STATIC_FLAGS, children }) => {
  const [journey] = useState(() => createProgressStore(p));
  const value = useMemo(() => ({ journey, settings, flags }), [journey, settings, flags]);
  return <JourneyContext.Provider value={value}>{children}</JourneyContext.Provider>;
};

const SMOOTHING = 6; // 1/s; inertial but settles within ~0.5 s

export const JourneyProgressProvider = ({
  freeze = false,
  debug = false,
  tier = 'medium',
  settings = DEFAULT_SETTINGS,
  reportFrame,
  onFirstFrame,
  children,
}) => {
  const invalidate = useThree((s) => s.invalidate);
  const [journey] = useState(() => createProgressStore(0));
  const firstFrame = useRef(true);

  useEffect(() => {
    let measured = false;
    const update = () => {
      const target = progressAt(window.scrollY, journey.vh, journey.spans);
      // Jump on the first reading (no glide in from Earth) and when frozen.
      journey.update(freeze || !measured ? { target, current: target } : { target });
      measured = true;
      invalidate();
    };
    const measure = () => {
      const vh = window.innerHeight;
      journey.update({ vh, spans: stopSpans(measureLayout(), vh) });
      update();
    };
    measure();

    // The one shared scroll listener (plan §4 rule 1), plus layout changes:
    // resizes, late fonts and images all move the sections.
    const unsubscribe = subscribe(update);
    const main = document.getElementById('main-content');
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (main) resize?.observe(main);
    window.addEventListener('resize', measure);
    // fonts.ready doesn't reject; if measure throws, let it surface (rule 10).
    document.fonts?.ready.then(measure);

    // The Now passing arrows swap a stop's photo without scrolling.
    const photos = new MutationObserver(() => invalidate());
    if (main) photos.observe(main, { subtree: true, attributes: true, attributeFilter: ['data-src'] });

    const onVisible = () => !document.hidden && invalidate();
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      unsubscribe();
      resize?.disconnect();
      photos.disconnect();
      window.removeEventListener('resize', measure);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [journey, invalidate, freeze]);

  // Negative priority: runs before the scenes' frames, without taking over
  // rendering (only priorities > 0 do that).
  useFrame((_, dt) => {
    if (document.hidden) return;
    reportFrame?.(dt);
    journey.update({ current: freeze ? journey.target : damp(journey.current, journey.target, SMOOTHING, dt) });
    if (journey.current !== journey.target) invalidate();
    if (firstFrame.current) {
      firstFrame.current = false;
      onFirstFrame?.();
    }
  }, -1);

  const flags = useMemo(() => ({ freeze, debug, tier }), [freeze, debug, tier]);
  const value = useMemo(() => ({ journey, settings, flags }), [journey, settings, flags]);
  return <JourneyContext.Provider value={value}>{children}</JourneyContext.Provider>;
};
