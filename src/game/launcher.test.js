import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeGame, isGameOpen, openGame, placeHitArea, registerHitArea, restoreFocus, subscribe } from './launcher';

describe('launcher', () => {
  afterEach(() => {
    closeGame();
    registerHitArea(null);
  });

  it('opens and closes, telling subscribers each time', () => {
    const fn = vi.fn();
    const off = subscribe(fn);
    openGame(null);
    expect(isGameOpen()).toBe(true);
    openGame(null); // already open: no second notification
    closeGame();
    expect(isGameOpen()).toBe(false);
    expect(fn).toHaveBeenCalledTimes(2);
    off();
  });

  it('gives focus back to whatever opened it, once the dialog has closed', () => {
    const button = document.createElement('button');
    document.body.append(button);
    openGame(button);
    button.blur();
    closeGame();
    // The dialog restores focus itself when it closes (in Safari, to the
    // body), so the launcher hands it back afterwards, not in closeGame.
    expect(document.activeElement).not.toBe(button);
    restoreFocus();
    expect(document.activeElement).toBe(button);
    restoreFocus(); // only once
    button.remove();
  });

  it('puts the hit area over the rocket, and hides it when the rocket is gone or tiny', () => {
    const el = document.createElement('button');
    registerHitArea(el);
    placeHitArea({ left: 100.4, top: 50, right: 160, bottom: 250 });
    expect(el.hidden).toBe(false);
    expect(el.style.transform).toBe('translate(100px, 50px)');
    expect(el.style.width).toBe('60px');
    expect(el.style.height).toBe('200px');
    placeHitArea({ left: 0, top: 0, right: 10, bottom: 20 });
    expect(el.hidden).toBe(true);
    placeHitArea(null);
    expect(el.hidden).toBe(true);
  });
});
