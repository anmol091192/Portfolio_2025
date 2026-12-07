import { useEffect, useState } from 'react';

/**
 * Dev/e2e only (?debug): outlines the 3D rocket's screen box (published by
 * RocketRig on <html data-rocket-box>) and every text box on screen, and
 * flags an overlap. Glass caption cards are outlined but not counted (they
 * sit above the canvas and keep their text readable; see placement.js).
 */
const TEXT_SELECTOR = '.stage__panel, .home__pad-panel, .home__liftoff-panel, .home__commander';
const GLASS_SELECTOR = '.stage__aside, .telemetry';

const visible = (r) => r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
const clip = (r) => ({
  left: Math.max(0, r.left),
  top: Math.max(0, r.top),
  right: Math.min(window.innerWidth, r.right),
  bottom: Math.min(window.innerHeight, r.bottom),
});
const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const measure = () => {
  const rocket = document.documentElement.dataset.rocketBox ? JSON.parse(document.documentElement.dataset.rocketBox) : null;
  const read = (sel, glass) =>
    [...document.querySelectorAll(sel)]
      .map((el) => el.getBoundingClientRect())
      .filter(visible)
      .map((r) => ({ ...clip(r), glass }));
  const text = [...read(TEXT_SELECTOR, false), ...read(GLASS_SELECTOR, true)];
  const overlap = Boolean(rocket) && text.some((t) => !t.glass && hit(rocket, t));
  return { rocket, text, overlap };
};

const style = (b) => ({ left: b.left, top: b.top, width: b.right - b.left, height: b.bottom - b.top });

const DebugOverlay = () => {
  const [state, setState] = useState({ rocket: null, text: [], overlap: false });

  useEffect(() => {
    let id;
    const tick = () => {
      setState(measure());
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div
      className="debug-overlay"
      aria-hidden="true"
      data-debug-overlay
      data-overlap={String(state.overlap)}
      data-rocket-box={state.rocket ? JSON.stringify(state.rocket) : ''}
      data-text-boxes={JSON.stringify(state.text)}
    >
      {state.text.map((b, i) => (
        <div key={i} className="debug-overlay__box" style={{ ...style(b), opacity: b.glass ? 0.5 : 1 }} />
      ))}
      {state.rocket && <div className="debug-overlay__box debug-overlay__box--rocket" style={style(state.rocket)} />}
    </div>
  );
};

export default DebugOverlay;
