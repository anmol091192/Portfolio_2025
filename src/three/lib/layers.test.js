import { describe, expect, it } from 'vitest';
import { activeLayers } from './layers';
import { JOURNEY } from '../../journey/config';
import { stopRange } from '../../journey/ranges';

describe('activeLayers', () => {
  it('is the current stop plus its neighbours', () => {
    // mid-home: earth and the next stop's jwst
    expect(activeLayers(0.05)).toEqual(['earth', 'jwst']);
    // mid-contact (last): singularity and the black hole before it
    expect(activeLayers(0.99)).toEqual(['blackhole', 'singularity']);
  });

  it('never mounts layers more than one stop away', () => {
    const [a] = stopRange('experience');
    expect(activeLayers(a + 0.01)).toEqual(['jwst']);
  });

  it('has both neighbours at every stop boundary', () => {
    for (let i = 1; i < JOURNEY.length; i += 1) {
      const [start] = stopRange(JOURNEY[i].id);
      const layers = activeLayers(start);
      expect(layers).toContain(JOURNEY[i - 1].scene);
      expect(layers).toContain(JOURNEY[i].scene);
    }
  });
});
