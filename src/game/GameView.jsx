import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Canvas } from '@react-three/fiber';
import content from '../data/flightGame.json';
import { prefersReducedMotion } from '../utils/scrollToSection';
import { CAMERA, dragTarget, playArea, pointerTarget } from './lib/flight';
import { createGame, nowPassing, retryChapter, scoreOf, SHIELDS, speedOf } from './lib/game';
import { chapters as chaptersOf, distanceAt, fill, formatDistance, formatTime } from './lib/route';
import { createSound, readMuted, saveMuted } from './lib/sound';
import { ACCENT } from './lib/sky';
import { readBest, recordRun } from './lib/best';
import { fetchWorldBest, submitRun } from './lib/worldBest';
import { readGameHooks } from './lib/hooks';
import { TEST_HOOKS_ENABLED } from '../three/lib/testHooks';
import GameScene from './scene/GameScene';
import './game.css';

const CHAPTERS = chaptersOf(content);
const newSeed = () => Math.floor(Math.random() * 1e6);
const HOOKS = readGameHooks(typeof window === 'undefined' ? '' : window.location.search, TEST_HOOKS_ENABLED, CHAPTERS.length);
const TOTAL = CHAPTERS.length;
const LAUNCH_SPEED = CHAPTERS[0].rules.speed[0];
const points = (n) => n.toLocaleString('en-US');
const KEYS = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
};

/** A tiny store so the HUD re-renders ~10 times a second without touching the canvas. */
const createHudStore = () => {
  let snapshot = null;
  const listeners = new Set();
  return {
    set(next) {
      snapshot = next;
      listeners.forEach((fn) => fn());
    },
    get: () => snapshot,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
};

const hudOf = (g) => {
  const chapter = g.chapters[g.chapter];
  const passing = nowPassing(g);
  return {
    chapter: g.chapter,
    distance: formatDistance(distanceAt(chapter, g.t)),
    time: formatTime(g.time),
    score: points(scoreOf(g)),
    speed: `×${(speedOf(g) / LAUNCH_SPEED).toFixed(1)}`,
    shields: g.shields,
    passing: passing ? { name: passing.name, fact: passing.fact } : null,
  };
};

const Rail = ({ current }) => (
  <ol className="game__rail" aria-hidden="true">
    <li className="game__rail-track">
      <span style={{ width: `${(current / (TOTAL - 1)) * 100}%` }} />
    </li>
    {CHAPTERS.map((c, i) => (
      <li key={c.id} className="game__rail-stop" data-state={i < current ? 'done' : i === current ? 'current' : 'next'} style={{ left: `${(i / (TOTAL - 1)) * 100}%` }}>
        <span className="game__rail-dot" />
        <span className="game__rail-label">{c.name}</span>
      </li>
    ))}
  </ol>
);

const SpeakerIcon = ({ muted }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" stroke="none" />
    {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12" />}
  </svg>
);

const Hud = ({ store, playing, muted, onMute, onPause, onClose }) => {
  const hud = useSyncExternalStore(store.subscribe, store.get);
  if (!hud) return null;
  const chapter = CHAPTERS[hud.chapter];
  return (
    <>
      <div className="game__top">
        <div className="game__readout glass mono" aria-hidden="true">
          <p className="eyebrow">
            Chapter {hud.chapter + 1} / {TOTAL} · {chapter.name}
          </p>
          <dl>
            <dt>{content.score}</dt>
            <dd data-field="score">{hud.score}</dd>
            <dt>{content.speed}</dt>
            <dd data-field="speed">{hud.speed}</dd>
            <dt>{content.distance}</dt>
            <dd data-field="distance">{hud.distance}</dd>
            <dt>{content.time}</dt>
            <dd>{hud.time}</dd>
          </dl>
        </div>
        <div className="game__buttons">
          <span className="game__shields" role="img" aria-label={`${content.shields}: ${hud.shields} of ${SHIELDS}`}>
            {Array.from({ length: SHIELDS }, (_, i) => (
              <span key={i} data-on={i < hud.shields ? '' : undefined} />
            ))}
          </span>
          <button type="button" className="icon-btn" aria-label={muted ? content.unmute : content.mute} aria-pressed={muted} onClick={onMute} data-field="mute">
            <SpeakerIcon muted={muted} />
          </button>
          {playing && (
            <button type="button" className="icon-btn" aria-label={content.pause} onClick={onPause}>
              <span aria-hidden="true">❚❚</span>
            </button>
          )}
          <button type="button" className="icon-btn" aria-label={content.close} onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </div>
      {hud.passing && (
        <aside className="game__passing now-passing glass glass--strong" aria-hidden="true">
          <p className="eyebrow">{content.nowPassing}</p>
          <p className="now-passing__title">{hud.passing.name}</p>
          <p className="now-passing__caption">{hud.passing.fact}</p>
        </aside>
      )}
      <Rail current={hud.chapter} />
    </>
  );
};

const Panel = ({ eyebrow, title, children, actions }) => {
  const first = useRef(null);
  useEffect(() => {
    first.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [title]);
  return (
    <div className="game__panel glass glass--strong" role="group" aria-labelledby="game-panel-title">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id="game-panel-title" className="game__title">
        {title}
      </h2>
      {children}
      <div className="game__actions" ref={first}>
        {actions}
      </div>
    </div>
  );
};

/**
 * Flight to infinity (lazy chunk). Screens: intro -> playing <-> paused ->
 * lost (retry the chapter) or won. The game state lives in a ref that only
 * the scene's frame loop steps; this component handles input, the HUD
 * and the overlays.
 */
const GameView = ({ onClose, Scene = GameScene }) => {
  const [reduced] = useState(prefersReducedMotion);
  const [touch] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true);
  const [screen, setScreen] = useState('intro');
  // What the overlays show, copied from the game when a screen changes
  // (the game itself is a mutable ref only the frame loop steps).
  const [info, setInfo] = useState({ chapter: 0, lastHit: null, time: 0, shields: SHIELDS, dodged: 0, score: 0 });
  const [banner, setBanner] = useState(null);
  const [announce, setAnnounce] = useState('');
  const [flash, setFlash] = useState(null);
  const [best, setBest] = useState(readBest);
  // The best score of every visitor: undefined while loading, null if none or offline.
  const [world, setWorld] = useState(undefined);
  const [record, setRecord] = useState(false);
  const [store] = useState(createHudStore);
  const [muted, setMuted] = useState(readMuted);
  const [sound] = useState(() => createSound({ muted: readMuted() }));
  // A lost WebGL context (GPU reset, too many tabs) is thrown to GameBoundary,
  // which offers to close: the site's own canvas is untouched.
  const [contextLost, setContextLost] = useState(false);
  if (contextLost) throw new Error('WebGL context lost');
  const surface = useRef(null);
  const shake = useRef(0);
  const keys = useRef({});
  const pointer = useRef({ target: null, drag: null });
  const [firstGame] = useState(() => {
    const aspect = typeof window === 'undefined' ? 16 / 9 : window.innerWidth / Math.max(1, window.innerHeight);
    const game = createGame({ chapters: CHAPTERS, area: playArea(aspect), seed: newSeed() });
    game.phase = 'ready'; // the start screen: the scene idles, nothing flies
    return game;
  });
  const gameRef = useRef(firstGame);
  const sync = useCallback(() => {
    const g = gameRef.current;
    setInfo({ chapter: g.chapter, lastHit: g.lastHit, time: g.time, shields: g.shields, dodged: g.dodged, score: scoreOf(g) });
  }, []);

  useEffect(() => {
    let live = true;
    fetchWorldBest().then((b) => live && setWorld(b));
    return () => {
      live = false;
    };
  }, []);

  /** Saves a finished run here and on the server; marks a new world record. */
  const finish = useCallback((g, won) => {
    const run = { score: scoreOf(g), chapter: g.chapter, won, time: g.time };
    setBest(recordRun(run));
    setRecord(false);
    submitRun(run).then((result) => {
      if (!result || gameRef.current !== g) return;
      if (result.best) setWorld(result.best);
      if (result.record) {
        setRecord(true);
        setAnnounce(content.newRecord);
      }
    });
  }, []);

  const showBanner = useCallback((index) => {
    setBanner({ index, key: Date.now() });
    setAnnounce(`Chapter ${index + 1} of ${TOTAL}: ${CHAPTERS[index].name}. ${CHAPTERS[index].where}.`);
  }, []);

  const launch = useCallback(() => {
    const g = gameRef.current;
    const fresh = createGame({ chapters: CHAPTERS, area: g.area, seed: newSeed(), startChapter: HOOKS.chapter ?? 0, invulnerable: HOOKS.god });
    gameRef.current = fresh;
    setRecord(false);
    store.set(hudOf(fresh));
    sync();
    setScreen('playing');
    showBanner(fresh.chapter);
    sound.start();
    sound.chapter();
    surface.current?.focus({ preventScroll: true });
  }, [store, showBanner, sync, sound]);

  const pause = useCallback(() => {
    const g = gameRef.current;
    if (g.phase !== 'playing') return;
    g.phase = 'paused';
    sound.pause();
    setScreen('paused');
  }, [sound]);

  const resume = useCallback(() => {
    const g = gameRef.current;
    if (g.phase !== 'paused') return;
    g.phase = 'playing';
    keys.current = {};
    sound.resume();
    setScreen('playing');
    surface.current?.focus({ preventScroll: true });
  }, [sound]);

  const retry = useCallback(() => {
    retryChapter(gameRef.current);
    store.set(hudOf(gameRef.current));
    sync();
    setScreen('playing');
    showBanner(gameRef.current.chapter);
    sound.resume();
    sound.chapter();
    surface.current?.focus({ preventScroll: true });
  }, [store, showBanner, sync, sound]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    saveMuted(next);
    sound.setMuted(next);
  }, [muted, sound]);

  // The audio context goes with the game.
  useEffect(() => () => sound.stop(), [sound]);

  const onEvents = useCallback(
    (events) => {
      const g = gameRef.current;
      for (const e of events) {
        if (e.type === 'chapter') {
          sync();
          showBanner(e.index);
          sound.chapter();
        }
        if (e.type === 'near') sound.near();
        if (e.type === 'hit') {
          sound.hit();
          shake.current = 0.35;
          setFlash({ kind: 'hit', key: Date.now() });
          if (g.shields > 0) setAnnounce(`Hit by ${e.object.name || CHAPTERS[g.chapter].filler}. Shields: ${g.shields} of ${SHIELDS}.`);
        }
        if (e.type === 'lost') {
          finish(g, false);
          sound.pause();
          sync();
          setScreen('lost');
        }
        if (e.type === 'won') {
          finish(g, true);
          sound.win();
          sync();
          setFlash({ kind: 'white', key: Date.now() });
          setScreen('won');
        }
      }
    },
    [showBanner, sync, finish, sound]
  );

  const onHud = useCallback(
    (state) => {
      store.set(hudOf(state));
      sound.setSpeed(speedOf(state) / LAUNCH_SPEED);
    },
    [store, sound]
  );

  const getInput = useCallback(() => {
    const k = keys.current;
    const ax = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    const ay = (k.up ? 1 : 0) - (k.down ? 1 : 0);
    if (ax || ay) return { ax, ay };
    return pointer.current.target ? { target: pointer.current.target } : {};
  }, []);

  // Keys: steer, P or Space to pause. Escape is the dialog's own (it closes).
  useEffect(() => {
    const down = (e) => {
      const dir = KEYS[e.code];
      if (dir) {
        keys.current[dir] = true;
        pointer.current.target = null;
        e.preventDefault();
      } else if (e.code === 'KeyM' && !e.repeat) {
        toggleMute();
      } else if ((e.code === 'KeyP' || e.code === 'Space') && !e.repeat) {
        if (e.target instanceof HTMLButtonElement && e.code === 'Space') return;
        e.preventDefault();
        if (gameRef.current.phase === 'playing') pause();
        else if (gameRef.current.phase === 'paused') resume();
      }
    };
    const up = (e) => {
      const dir = KEYS[e.code];
      if (dir) keys.current[dir] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [pause, resume, toggleMute]);

  // Leaving the tab or window pauses the flight.
  useEffect(() => {
    const away = () => {
      if (document.hidden || !document.hasFocus()) pause();
    };
    document.addEventListener('visibilitychange', away);
    window.addEventListener('blur', away);
    return () => {
      document.removeEventListener('visibilitychange', away);
      window.removeEventListener('blur', away);
    };
  }, [pause]);

  const onPointerMove = (e) => {
    const rect = surface.current.getBoundingClientRect();
    const p = pointer.current;
    if (e.pointerType === 'mouse') {
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = 1 - ((e.clientY - rect.top) / rect.height) * 2;
      p.target = pointerTarget(nx, ny, rect.width / rect.height);
    } else if (p.drag) {
      p.target = dragTarget(p.drag.start, e.clientX - p.drag.x, e.clientY - p.drag.y, rect.height);
    }
  };
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse') return;
    const { x, y } = gameRef.current.rocket;
    pointer.current.drag = { x: e.clientX, y: e.clientY, start: { x, y } };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerUp = (e) => {
    if (e.pointerType === 'mouse') return;
    pointer.current.drag = null;
    pointer.current.target = null;
  };

  const accent = screen === 'won' ? 'gold' : ACCENT[CHAPTERS[info.chapter].id] || 'blue';
  const lostTo = info.lastHit;
  const bests = [world && `${content.worldBest} ${points(world.score)}`, best && `${content.yourBest} ${points(best.score)}`].filter(Boolean).join(' · ');
  const result = fill(content.result, { score: points(info.score), time: formatTime(info.time), dodged: info.dodged });
  const scores = (
    <>
      <p className="game__best mono" data-field="result">
        {result}
      </p>
      {record ? <p className="game__record">{content.newRecord}</p> : bests && <p className="game__best mono">{bests}</p>}
    </>
  );

  return (
    <div className="game" data-accent={accent} data-screen={screen}>
      <div
        ref={surface}
        className="game__surface"
        tabIndex={-1}
        onPointerMove={onPointerMove}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={(e) => e.pointerType === 'mouse' && (pointer.current.target = null)}
      >
        <Canvas
          className="game__canvas"
          dpr={[1, 1.5]}
          flat
          gl={{ antialias: false, powerPreference: 'high-performance' }}
          camera={{ position: [0, CAMERA.y, CAMERA.z], fov: CAMERA.fov, near: 0.1, far: 420 }}
          onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', () => setContextLost(true), { once: true })}
        >
          <Scene gameRef={gameRef} getInput={getInput} onEvents={onEvents} onHud={onHud} reduced={reduced} shake={shake} narrow={touch} />
        </Canvas>
      </div>

      {screen !== 'intro' && <Hud store={store} playing={screen === 'playing'} muted={muted} onMute={toggleMute} onPause={pause} onClose={onClose} />}

      {banner && screen === 'playing' && (
        <div key={banner.key} className="game__banner" aria-hidden="true">
          <p className="eyebrow">
            Chapter {banner.index + 1} / {TOTAL}
          </p>
          <p className="game__banner-title">{CHAPTERS[banner.index].name}</p>
          <p className="game__banner-where mono">{CHAPTERS[banner.index].where}</p>
        </div>
      )}

      {flash && <div key={flash.key} className={`game__flash game__flash--${flash.kind}`} aria-hidden="true" />}

      {screen === 'intro' && (
        <Panel
          eyebrow={`AK-01 · ${TOTAL} chapters`}
          title={content.title}
          actions={
            <>
              <button type="button" className="btn btn--primary" onClick={launch}>
                {content.launch} <span aria-hidden="true">▸</span>
              </button>
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                {content.won.back}
              </button>
            </>
          }
        >
          <p className="game__lead">{content.lead}</p>
          <p className="game__hint mono">{touch ? content.controls.touch : content.controls.pointer}</p>
          {bests && (
            <p className="game__best mono" data-field="bests">
              {bests}
            </p>
          )}
        </Panel>
      )}

      {screen === 'paused' && (
        <Panel
          title={content.paused}
          actions={
            <>
              <button type="button" className="btn btn--primary" onClick={resume}>
                {content.resume}
              </button>
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                {content.won.back}
              </button>
            </>
          }
        />
      )}

      {screen === 'lost' && (
        <Panel
          eyebrow={fill(content.lost.eyebrow, { chapter: info.chapter + 1, total: TOTAL })}
          title={fill(content.lost.title, { name: lostTo?.name || `a ${CHAPTERS[info.chapter].filler.toLowerCase()}` })}
          actions={
            <>
              <button type="button" className="btn btn--primary" onClick={retry}>
                {content.lost.retry}
              </button>
              <button type="button" className="btn btn--ghost" onClick={launch}>
                {content.lost.restart}
              </button>
            </>
          }
        >
          {lostTo?.fact && <p className="game__lead">{lostTo.fact}</p>}
          {scores}
        </Panel>
      )}

      {screen === 'won' && (
        <Panel
          eyebrow={fill(content.won.eyebrow, { total: TOTAL })}
          title={content.won.title}
          actions={
            <>
              <button type="button" className="btn btn--primary" onClick={launch}>
                {content.won.again}
              </button>
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                {content.won.back}
              </button>
            </>
          }
        >
          <p className="game__lead">{content.won.text}</p>
          {scores}
        </Panel>
      )}

      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
    </div>
  );
};

export default GameView;
