import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import JourneyCanvasMount, { CanvasBoundary } from './JourneyCanvasMount';

const now = (cb) => {
  cb();
  return () => {};
};
const FakeCanvas = ({ onReady }) => {
  onReady();
  return <div data-testid="canvas" />;
};

const stubMotion = (reduce) =>
  vi.spyOn(window, 'matchMedia').mockImplementation((q) => ({
    matches: reduce && q.includes('reduce'),
    media: q,
    addEventListener() {},
    removeEventListener() {},
  }));

const stubWebgl = (ok) =>
  vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(() => (ok ? { getExtension: () => null } : null));

describe('JourneyCanvasMount', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.webgl;
  });
  afterEach(() => vi.restoreAllMocks());

  it('mounts the canvas with WebGL and normal motion, and turns 3D on', () => {
    stubMotion(false);
    stubWebgl(true);
    render(<JourneyCanvasMount schedule={now} Canvas={FakeCanvas} />);
    expect(screen.getByTestId('canvas')).toBeInTheDocument();
    expect(document.documentElement.dataset.webgl).toBe('on');
  });

  it('is not mounted with reduced motion', () => {
    stubMotion(true);
    stubWebgl(true);
    render(<JourneyCanvasMount schedule={now} Canvas={FakeCanvas} />);
    expect(screen.queryByTestId('canvas')).toBeNull();
    expect(document.documentElement.dataset.webgl).toBe('off');
  });

  it('is not mounted without WebGL', () => {
    stubMotion(false);
    stubWebgl(false);
    render(<JourneyCanvasMount schedule={now} Canvas={FakeCanvas} />);
    expect(screen.queryByTestId('canvas')).toBeNull();
    expect(document.documentElement.dataset.webgl).toBe('off');
  });

  it('waits for the scheduler before mounting', () => {
    stubMotion(false);
    stubWebgl(true);
    render(<JourneyCanvasMount schedule={() => () => {}} Canvas={FakeCanvas} />);
    expect(screen.queryByTestId('canvas')).toBeNull();
  });
});

describe('CanvasBoundary', () => {
  afterEach(() => vi.restoreAllMocks());

  it('catches a throwing child, renders nothing and turns 3D off with one warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {}); // React's own report
    const Boom = () => {
      throw new Error('shader failed');
    };
    const { container } = render(
      <CanvasBoundary>
        <Boom />
      </CanvasBoundary>
    );
    expect(container).toBeEmptyDOMElement();
    expect(document.documentElement.dataset.webgl).toBe('off');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
