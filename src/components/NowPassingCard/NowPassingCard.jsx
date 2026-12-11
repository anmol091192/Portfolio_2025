import { galleryLabel, telescopeLine } from '../../journey/gallery';

/**
 * "Now passing" caption for a photo stop (replaces ImageInfoOverlay): the
 * image's title, which telescope took it, a one-line caption and the credit.
 * The credit line is always shown: the ESA licence requires it to be
 * reproduced unaltered and readable next to the image.
 */
const NowPassingCard = ({ images, index, onPrev, onNext }) => {
  const image = images[index];
  if (!image) return null;
  const scope = telescopeLine(image);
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
      {scope && (
        <p className="now-passing__scope" title={scope.title}>
          {scope.text}
        </p>
      )}
      <p className="now-passing__caption">{image.caption}</p>
      <p className="now-passing__credit">Credit: {image.credit}</p>
    </aside>
  );
};

export default NowPassingCard;
