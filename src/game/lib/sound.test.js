import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSound, engineAt, MUTED_KEY, readMuted, saveMuted } from './sound';

describe('engineAt', () => {
  it('roars deeper and quieter at launch, brighter and louder as the speed rises', () => {
    const slow = engineAt(1);
    const fast = engineAt(2.4);
    expect(fast.roar).toBeGreaterThan(slow.roar);
    expect(fast.gain).toBeGreaterThan(slow.gain);
    expect(fast.rumble).toBeGreaterThan(slow.rumble);
  });

  it('is noise, not a tone (a tone sounds like a helicopter), in a gentle range whatever it is given', () => {
    for (const ratio of [-5, 0, 1, 3, 100, NaN]) {
      const e = engineAt(ratio);
      expect(e).not.toHaveProperty('freq');
      expect(e.roar).toBeGreaterThanOrEqual(300);
      expect(e.roar).toBeLessThanOrEqual(2000);
      expect(e.rumble).toBeLessThanOrEqual(200);
      expect(e.gain).toBeLessThanOrEqual(0.25);
    }
  });
});

describe('mute setting', () => {
  beforeEach(() => localStorage.clear());

  it('is on (sound plays) by default, and remembered once changed', () => {
    expect(readMuted()).toBe(false);
    saveMuted(true);
    expect(localStorage.getItem(MUTED_KEY)).toBe('1');
    expect(readMuted()).toBe(true);
    saveMuted(false);
    expect(readMuted()).toBe(false);
  });

  it('survives storage that throws', () => {
    const storage = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    expect(readMuted(storage)).toBe(false);
    expect(() => saveMuted(true, storage)).not.toThrow();
  });
});

describe('createSound', () => {
  it('does nothing, and never throws, where the browser has no Web Audio', () => {
    const sound = createSound({ AudioContext: undefined });
    expect(sound.available).toBe(false);
    for (const call of ['start', 'pause', 'resume', 'hit', 'near', 'chapter', 'win', 'stop']) expect(() => sound[call]()).not.toThrow();
    expect(() => sound.setSpeed(2)).not.toThrow();
    expect(() => sound.setMuted(true)).not.toThrow();
  });

  it('turns into a no-op if the audio context fails to start', () => {
    const Broken = vi.fn(() => {
      throw new Error('blocked');
    });
    const sound = createSound({ AudioContext: Broken });
    expect(() => sound.start()).not.toThrow();
    expect(() => sound.hit()).not.toThrow();
  });

  it('swallows a rejected pause, resume or close (the context closed meanwhile)', async () => {
    const rejected = () => Promise.reject(new Error('AudioContext is closed.'));
    const node = () => ({ connect: (n) => n || node(), gain: { value: 0, setTargetAtTime() {} }, frequency: { value: 0, setTargetAtTime() {} }, Q: { value: 0 }, start() {} });
    class FakeContext {
      state = 'running';
      sampleRate = 8000;
      currentTime = 0;
      destination = {};
      createGain = node;
      createBiquadFilter = node;
      createBufferSource = node;
      createBuffer = () => ({ getChannelData: () => new Float32Array(8) });
      suspend = rejected;
      resume = rejected;
      close = rejected;
    }
    const errors = [];
    const onRejection = (e) => errors.push(e);
    process.on('unhandledRejection', onRejection);
    const sound = createSound({ AudioContext: FakeContext });
    sound.start();
    sound.pause();
    sound.stop();
    await new Promise((r) => setTimeout(r, 10));
    process.off('unhandledRejection', onRejection);
    expect(errors).toEqual([]);
  });
});
