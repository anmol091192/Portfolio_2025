import { afterEach, describe, expect, it, vi } from 'vitest';
import { webglSupported } from './env';

describe('webglSupported', () => {
  afterEach(() => vi.restoreAllMocks());

  it('detects a context without releasing it (Firefox logs "context lost" otherwise)', () => {
    const loseContext = vi.fn();
    const getExtension = vi.fn(() => ({ loseContext }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ getExtension });
    expect(webglSupported()).toBe(true);
    expect(getExtension).not.toHaveBeenCalled();
    expect(loseContext).not.toHaveBeenCalled();
  });

  it('is false when no context can be made, or creating one throws', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(webglSupported()).toBe(false);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(webglSupported()).toBe(false);
  });
});
