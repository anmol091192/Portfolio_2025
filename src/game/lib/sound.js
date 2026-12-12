/**
 * Flight to infinity: sound, synthesised with Web Audio (no audio files).
 *
 * - an engine roar that rises with the speed: filtered noise only, a
 *   mid-range roar over a deep rumble (pitched tones beat against each
 *   other and sound like a helicopter);
 * - a whoosh for a near miss, a thump for a hit, a soft chime for each new
 *   chapter, and a rising chord for reaching TON 618.
 *
 * On by default, with a mute toggle remembered in localStorage. It starts
 * on Launch (a click, so browsers allow audio). Everything fails quietly:
 * without Web Audio, or if the context won't start, the game is silent.
 */
export const MUTED_KEY = 'ak01-flight-muted';

const store = () => (typeof localStorage === 'undefined' ? null : localStorage);

export const readMuted = (storage = store()) => {
  try {
    return storage?.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
};

export const saveMuted = (muted, storage = store()) => {
  try {
    storage?.setItem(MUTED_KEY, muted ? '1' : '0');
  } catch {
    // Private mode: the setting lasts for this visit only.
  }
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * The engine at `ratio` times the launch speed (1 at launch, about 2.4 at
 * TON 618): the roar's low-pass cutoff (Hz), the rumble's cutoff (Hz) and
 * the overall level.
 */
export const engineAt = (ratio) => {
  const x = clamp(Number.isFinite(ratio) ? (ratio - 1) / 1.4 : 0, 0, 1);
  return { roar: 520 + 900 * x, rumble: 110 + 60 * x, gain: 0.1 + 0.06 * x };
};

const MASTER = 0.6;

const defaultContext = () => (typeof window === 'undefined' ? undefined : window.AudioContext || window.webkitAudioContext);

export const createSound = ({ AudioContext = defaultContext(), muted: startMuted = false } = {}) => {
  let ctx = null;
  let master = null;
  let engine = null;
  let noise = null;
  let muted = startMuted;
  let dead = typeof AudioContext !== 'function';

  // Any audio failure silences the game for good rather than breaking it.
  const safely = (fn) => (...args) => {
    if (dead) return;
    try {
      fn(...args);
    } catch {
      dead = true;
    }
  };

  // Pink-ish noise (Paul Kellet's filter): a full, even hiss, softer than white.
  // suspend/resume/close return promises that reject if the context closed
  // meanwhile (the game shut while a pause was pending): ignore those too.
  const quietly = (promise) => promise?.catch?.(() => {});

  const noiseBuffer = () => {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.2;
    }
    return buffer;
  };

  const loop = (filterType, frequency, q, level, destination) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = level;
    src.connect(filter).connect(gain).connect(destination);
    // Different start points, so the two layers never line up into a pattern.
    src.start(0, Math.random() * 2);
    return { src, filter };
  };

  const build = () => {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER;
    master.connect(ctx.destination);
    noise = noiseBuffer();

    const gain = ctx.createGain();
    gain.gain.value = 0;
    // A gentle high-pass keeps the roar from booming on laptop speakers.
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 40;
    highpass.connect(gain).connect(master);
    const roar = loop('lowpass', 520, 0.4, 0.9, highpass);
    const rumble = loop('lowpass', 110, 0.6, 1.6, highpass);
    engine = { gain, roar, rumble };
  };

  const setSpeed = safely((ratio) => {
    if (!engine) return;
    const e = engineAt(ratio);
    const now = ctx.currentTime;
    engine.roar.filter.frequency.setTargetAtTime(e.roar, now, 0.4);
    engine.rumble.filter.frequency.setTargetAtTime(e.rumble, now, 0.4);
    engine.gain.gain.setTargetAtTime(e.gain, now, 0.4);
  });

  const start = safely(() => {
    if (!ctx) build();
    if (ctx.state === 'suspended') quietly(ctx.resume());
    setSpeed(1);
  });

  const envelope = (node, peak, attack, decay) => {
    const now = ctx.currentTime;
    node.gain.setValueAtTime(0.0001, now);
    node.gain.exponentialRampToValueAtTime(peak, now + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
  };

  const burst = (type, from, to, peak, decay) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = 0.8;
    const now = ctx.currentTime;
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + decay);
    const g = ctx.createGain();
    src.connect(filter).connect(g).connect(master);
    envelope(g, peak, 0.04, decay);
    src.start(now, Math.random());
    src.stop(now + decay + 0.1);
  };

  const tone = (freq, peak, attack, decay, type = 'sine', delay = 0) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    o.connect(g).connect(master);
    const now = ctx.currentTime + delay;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
    o.start(now);
    o.stop(now + attack + decay + 0.05);
    return o;
  };

  return {
    available: !dead,
    start,
    setSpeed,
    near: safely(() => ctx && burst('bandpass', 2400, 500, 0.5, 0.45)),
    hit: safely(() => {
      if (!ctx) return;
      const o = tone(110, 0.9, 0.005, 0.5);
      o.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.45);
      burst('lowpass', 1200, 200, 0.7, 0.35);
    }),
    chapter: safely(() => {
      if (!ctx) return;
      tone(659.25, 0.18, 0.02, 1.6); // E5
      tone(987.77, 0.12, 0.02, 1.9, 'sine', 0.14); // B5
    }),
    win: safely(() => {
      if (!ctx) return;
      [261.63, 329.63, 392, 523.25].forEach((f, i) => tone(f, 0.16, 1.2, 3.5, 'triangle', i * 0.18)); // C major, rising
      engine?.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.8);
    }),
    pause: safely(() => ctx?.state === 'running' && quietly(ctx.suspend())),
    resume: safely(() => ctx?.state === 'suspended' && quietly(ctx.resume())),
    setMuted: safely((value) => {
      muted = value;
      if (master) master.gain.setTargetAtTime(value ? 0 : MASTER, ctx.currentTime, 0.05);
    }),
    stop: safely(() => {
      if (!ctx) return;
      const c = ctx;
      ctx = null;
      engine = null;
      quietly(c.close());
    }),
  };
};
