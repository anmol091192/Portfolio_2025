import { useSyncExternalStore } from 'react';
import { webglSupported } from '../three/env';

/**
 * The small, always-loaded side of Flight to infinity: whether the game is
 * open, who opened it (focus goes back there on close), and the invisible
 * button over the 3D rocket. The game itself (three.js scene, HUD, rules)
 * is a lazy chunk that loads on the first open.
 */

let open = false;
let opener = null;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

/**
 * Downloads the game chunk. Cached once it succeeds; a failure clears the
 * cache so the next open (or prefetch) tries again.
 */
let loading = null;
export const loadGame = () => {
  loading ||= import('./GameView').catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
};
/** Warms the cache; never throws. */
export const prefetchGame = () => {
  loadGame().catch(() => {});
};

export const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const isGameOpen = () => open;
export const useGameOpen = () => useSyncExternalStore(subscribe, isGameOpen, () => false);

/**
 * from: the element to give focus back to on close. Omitted: whatever has
 * focus now. null: nothing (the invisible rocket buttons, which are
 * hidden from assistive tech and must not receive focus).
 */
export const openGame = (from) => {
  if (open) return;
  opener = from === undefined && typeof document !== 'undefined' ? document.activeElement : from;
  open = true;
  emit();
};

export const closeGame = () => {
  if (!open) return;
  open = false;
  emit();
};

/**
 * Gives focus back to the opener. Called by the dialog after it has closed:
 * a closing <dialog> moves focus itself (Safari, which doesn't focus a
 * clicked button, sends it to the body), so this must come after.
 */
export const restoreFocus = () => {
  if (open) return;
  opener?.focus?.({ preventScroll: true });
  opener = null;
};

let supported = null;
/** The game needs WebGL (checked once). Reduced motion does not stop it: it only starts on request. */
export const gameSupported = () => {
  if (supported === null) supported = webglSupported();
  return supported;
};
/** Tests only. */
export const resetGameSupport = (value = null) => {
  supported = value;
};

let hitArea = null;
export const registerHitArea = (el) => {
  hitArea = el;
};

const MIN_HIT_PX = 36;

/**
 * Moves the invisible button over the 3D rocket (RocketRig calls this every
 * frame with the rocket's screen box), or hides it (null, or a rocket too
 * small to aim at, as when it falls into the black hole).
 */
export const placeHitArea = (box) => {
  const el = hitArea;
  if (!el) return;
  const h = box ? box.bottom - box.top : 0;
  if (!box || h < MIN_HIT_PX) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.style.transform = `translate(${Math.round(box.left)}px, ${Math.round(box.top)}px)`;
  el.style.width = `${Math.round(box.right - box.left)}px`;
  el.style.height = `${Math.round(h)}px`;
};
