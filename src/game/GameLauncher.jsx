import { Component, Suspense, lazy, useEffect, useRef } from 'react';
import { getSectionData } from '../data/usePortfolioData';
import { closeGame, gameSupported, loadGame, openGame, prefetchGame, registerHitArea, restoreFocus, useGameOpen } from './launcher';

// The scene, the rules and the copy load on demand (three.js is already in
// the page for the journey). A failed download swaps in a new lazy(), so
// the next open tries again instead of failing forever.
const makeLazy = () =>
  lazy(() =>
    loadGame().catch((error) => {
      LazyGame = makeLazy();
      throw error;
    })
  );
let LazyGame = makeLazy();
const warm = () => prefetchGame();

/** A failure inside the game (chunk, WebGL, shader) shows a note, not a broken page. */
class GameBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.warn('[game] could not start:', error?.message || error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="game__fallback">
        <p>{this.props.copy.error}</p>
        <button type="button" className="btn btn--primary" onClick={closeGame}>
          {this.props.copy.close}
        </button>
      </div>
    );
  }
}

/**
 * The invisible button over the 3D rocket (desktop, WebGL on). RocketRig
 * moves it every frame via placeHitArea. Not in the tab order: keyboard
 * and screen-reader visitors get the "Keep flying" button at the end.
 */
const RocketHitArea = ({ label }) => {
  const ref = useRef(null);
  useEffect(() => {
    registerHitArea(ref.current);
    return () => registerHitArea(null);
  }, []);
  return (
    <button
      ref={ref}
      type="button"
      className="rocket-hit"
      hidden
      tabIndex={-1}
      aria-hidden="true"
      title={label}
      onPointerEnter={warm}
      onClick={() => openGame(null)}
    />
  );
};

/** The game's dialog. Always in the page (closed) when the device can run it. */
const GameLauncher = () => {
  const copy = getSectionData('game');
  const open = useGameOpen();
  const dialog = useRef(null);

  // Fetch the game quietly once the page has settled, unless the visitor
  // saves data, so the first open doesn't wait on the network.
  useEffect(() => {
    if (!gameSupported() || navigator.connection?.saveData) return undefined;
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1));
    const timer = setTimeout(() => idle(warm), 6000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return undefined;
    if (open) {
      document.documentElement.dataset.game = 'on';
      if (typeof d.showModal === 'function') {
        if (!d.open) d.showModal();
      } else d.setAttribute('open', '');
    } else {
      delete document.documentElement.dataset.game;
      if (typeof d.close === 'function' && d.open) d.close();
      else d.removeAttribute('open');
      restoreFocus();
    }
    return undefined;
  }, [open]);

  if (!gameSupported()) return null;
  return (
    <>
      <RocketHitArea label={copy.rocketLabel} />
      <dialog
        ref={dialog}
        className="game-dialog"
        aria-label={copy.title}
        onCancel={(e) => {
          e.preventDefault();
          closeGame();
        }}
      >
        {open && (
          <GameBoundary copy={copy}>
            <Suspense fallback={<p className="game__loading mono">{copy.loading}</p>}>
              <LazyGame onClose={closeGame} />
            </Suspense>
          </GameBoundary>
        )}
      </dialog>
    </>
  );
};

/** "Keep flying ▸" at the Singularity: the keyboard-reachable way in. */
export const KeepFlying = () => {
  const copy = getSectionData('game');
  if (!gameSupported()) return null;
  return (
    <button
      type="button"
      className="keep-flying glass"
      onClick={(e) => openGame(e.currentTarget)}
      onPointerEnter={warm}
      onFocus={warm}
      aria-describedby="keep-flying-hint"
    >
      <span className="eyebrow">{copy.keepFlying}</span>
      <span aria-hidden="true"> ▸</span>
      <span id="keep-flying-hint" className="keep-flying__hint">
        {copy.keepFlyingHint}
      </span>
    </button>
  );
};

/** The static rocket opens the game too (phones, tablets, no 3D). */
export const RocketButton = () => {
  const copy = getSectionData('game');
  if (!gameSupported()) return null;
  return (
    <button
      type="button"
      className="stage__rocket-btn"
      tabIndex={-1}
      aria-hidden="true"
      title={copy.rocketLabel}
      onPointerDown={warm}
      onClick={() => openGame(null)}
    />
  );
};

export default GameLauncher;
