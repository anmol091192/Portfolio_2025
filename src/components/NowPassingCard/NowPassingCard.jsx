import { galleryLabel } from '../../journey/gallery';

/**
 * "Now passing" caption for a JWST stop (replaces ImageInfoOverlay). The
 * credit line is always shown: ESA/Webb's licence requires it to be
 * reproduced unaltered and readable next to the image.
 */
const NowPassingCard = ({ images, index, onPrev, onNext }) => {
  const image = images[index];
  if (!image) return null;
  return (
    <aside className="now-passing glass glass--strong" aria-label="Now passing">
      <div className="now-passing__head">
        <p className="eyebrow">
          Now passing · <span>{galleryLabel(index, images.length)}</span>
        </p>
        <span style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="icon-btn" aria-label="Previous image" onClick={onPrev}>
            ‹
          </button>
          <button type="button" className="icon-btn" aria-label="Next image" onClick={onNext}>
            ›
          </button>
        </span>
      </div>
      <a className="now-passing__title" href={image.sourceUrl} target="_blank" rel="noopener noreferrer">
        {image.title}
      </a>
      <p className="now-passing__caption">{image.caption}</p>
      <p className="now-passing__credit">Credit: {image.credit}</p>
    </aside>
  );
};

export default NowPassingCard;
