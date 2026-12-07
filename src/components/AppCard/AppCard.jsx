import { useState } from 'react';
import { shown, shownList } from '../../utils/isTodo';

/**
 * A live side project. Owner placeholders (status/techStack/highlights
 * starting with TODO) are never rendered. Screenshots may not exist yet, so
 * a styled placeholder takes over when the image fails to load.
 */
const AppCard = ({ app, launchLabel = 'Launch' }) => {
  const [shotFailed, setShotFailed] = useState(false);
  const status = shown(app.status);
  const tech = shownList(app.techStack);
  const highlights = shownList(app.highlights);
  const descId = `${app.id}-newtab`;

  return (
    <li className="app-card glass" data-app={app.id}>
      {shotFailed || !app.screenshot ? (
        <div className="app-card__placeholder" aria-hidden="true" data-placeholder>
          {app.name}
        </div>
      ) : (
        <img
          className="app-card__shot"
          src={app.screenshot}
          alt={`Screenshot of ${app.name}`}
          width="1280"
          height="800"
          loading="lazy"
          decoding="async"
          onError={() => setShotFailed(true)}
        />
      )}
      <div className="app-card__body">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h3 className="card__title" style={{ margin: 0 }}>
            {app.name}
          </h3>
          {status && <span className="badge mono">{status}</span>}
        </div>
        <p className="card__text">{app.tagline}</p>
        {/* The longer description only fills in when there are no highlights;
            with both, the card repeats itself and runs under the rail. */}
        {highlights.length === 0 && shown(app.description) && <p className="card__text">{app.description}</p>}
        {highlights.length > 0 && (
          <ul className="card__list">
            {highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        )}
        {tech.length > 0 && (
          <ul className="chips" aria-label={`${app.name} tech stack`} style={{ marginTop: 12 }}>
            {tech.map((t) => (
              <li key={t} className="chip">
                {t}
              </li>
            ))}
          </ul>
        )}
        <div className="card__actions">
          <a
            className="btn btn--primary btn--small"
            href={app.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-describedby={descId}
          >
            {launchLabel} {app.name} <span aria-hidden="true">↗</span>
          </a>
          <span id={descId} className="sr-only">
            Opens in a new tab
          </span>
        </div>
      </div>
    </li>
  );
};

export default AppCard;
