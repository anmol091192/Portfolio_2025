import { useRef } from 'react';
import RocketSvg from '../RocketSvg/RocketSvg';
import useNearViewport from '../../hooks/useNearViewport';
import { getStop } from '../../journey/selectors';
import { getPersonalInfo } from '../../data/usePortfolioData';
import { RocketButton } from '../../game/GameLauncher';

/**
 * Layout primitives every stop shares (plan §2): a full-viewport stage with
 * its scenery behind a legibility scrim, the rocket zone on the left and the
 * content panel on the right. The DOM scenery and rocket are the static
 * journey. When the WebGL canvas draws a layer, CSS hides its DOM version
 * via html[data-webgl="on"] (Phase 3: the JWST photos), so this layout is
 * also the permanent fallback.
 */

const pct = (v) => `${(v ?? 0.5) * 100}%`;

/**
 * Static scenery for a stop: a telescope photo or a CSS-drawn scene. The
 * photo gets its src only once the stop is near the screen after load
 * (useNearViewport), so off-screen photos never compete with the first
 * screen. A robot-added photo also has a portrait crop (srcMobile, cut
 * around the focal point): portrait screens load that instead of enlarging
 * a landscape file ~3× to fill their height, framed on its own focal point
 * (--mfx). Older single-file photos look the same on every screen.
 */
export const Backdrop = ({ scene, image }) => {
  const ref = useRef(null);
  const near = useNearViewport(ref);
  const show = near && scene === 'jwst' && image?.src;
  const portrait = Boolean(image?.srcMobile);
  const img = scene === 'jwst' && image?.src && (
    <img
      className="stage__img"
      src={show ? image.src : undefined}
      alt=""
      decoding="async"
      data-deferred={show ? undefined : ''}
      data-portrait={portrait ? '' : undefined}
      style={{
        '--fx': pct(image.focal?.x),
        '--fy': pct(image.focal?.y),
        ...(portrait && { '--mfx': pct(image.focalMobile?.x), '--mfy': pct(image.focalMobile?.y ?? image.focal?.y) }),
      }}
    />
  );
  return (
    // data-src tells the WebGL backdrop which photo this stop shows right now
    // (the Now passing arrows change it), so 3D and DOM always agree.
    <div
      ref={ref}
      className="stage__backdrop"
      aria-hidden="true"
      data-backdrop={scene}
      data-src={scene === 'jwst' ? image?.src : undefined}
    >
      {img &&
        (portrait ? (
          <picture>
            <source media="(max-aspect-ratio: 4/5)" srcSet={show ? image.srcMobile : undefined} />
            {img}
          </picture>
        ) : (
          img
        ))}
      {scene === 'blackhole' && (
        <div className="scene--blackhole" style={{ position: 'absolute', inset: 0 }}>
          <div className="scene-stars" />
          <div className="blackhole">
            <div className="blackhole__arch" />
            <div className="blackhole__under" />
            <div className="blackhole__band blackhole__band--far" />
            <div className="blackhole__shadow" />
            <div className="blackhole__band blackhole__band--near" />
          </div>
        </div>
      )}
      {scene === 'singularity' && (
        <div className="scene--singularity" style={{ position: 'absolute', inset: 0 }}>
          <div className="singularity__rays" />
          <div className="singularity__core" />
        </div>
      )}
    </div>
  );
};

/**
 * The static rocket at a stop's anchor. Desktop uses JOURNEY[stop].rocket,
 * narrower screens the `mobile` anchor (via CSS custom properties, so the
 * switch needs no JS and is right on first paint). Clicking it opens the
 * game (Flight to infinity) where the device can run it.
 */
export const StageRocket = ({ anchor, mobile, flame = 'deep' }) => {
  const { profileImage } = getPersonalInfo();
  const m = mobile || anchor;
  return (
    <div
      className="stage__rocket"
      data-rocket
      style={{
        '--x': anchor.x,
        '--y': anchor.y,
        '--h': anchor.h,
        '--roll': `${anchor.roll}deg`,
        '--mh': m.h,
        '--mroll': `${m.roll}deg`,
      }}
    >
      <RocketSvg flame={flame} photo={profileImage} />
      <RocketButton />
    </div>
  );
};

/**
 * One stop of the journey. `aside` is the bottom-left caption card
 * (Now passing / rendered-scene note).
 */
export const StageSection = ({ id, image, flame, aside, children, labelledBy }) => {
  const stop = getStop(id);
  return (
    <section
      id={id}
      className="stage"
      data-scene={stop.scene}
      data-accent={stop.accent}
      aria-labelledby={labelledBy || `${id}-title`}
    >
      <Backdrop scene={stop.scene} image={image} />
      <div className="stage__scrim" aria-hidden="true" />
      <StageRocket anchor={stop.rocket} mobile={stop.mobile} flame={flame} />
      <div className="stage__panel">{children}</div>
      {aside && <div className="stage__aside">{aside}</div>}
    </section>
  );
};

export default StageSection;
