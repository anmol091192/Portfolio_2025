import { getSectionData } from '../../data/usePortfolioData';
import { stageEyebrow } from '../../journey/flightPlan';
import StageSection from '../../components/Stage/Stage';
import NowPassingCard from '../../components/NowPassingCard/NowPassingCard';
import useGalleryCursor from '../../hooks/useGalleryCursor';

export const isCurrentRole = (role) => /present/i.test(role.duration || '');

/**
 * Timeline of roles. The current role is highlighted with its first two
 * achievements; earlier roles show one line. Every role keeps its full list
 * behind a native disclosure, so nothing from the resume is lost.
 */
const Role = ({ role }) => {
  const current = isCurrentRole(role);
  const preview = role.achievements.slice(0, current ? 2 : 1);
  const rest = role.achievements.slice(preview.length);
  return (
    <li className={`card glass ${current ? 'card--featured' : ''}`} data-current={current || undefined}>
      <div className="card__meta mono">
        <span>{role.duration}</span>
        <span>{role.location}</span>
      </div>
      <h3 className="card__title">
        {role.position} · {role.company}
      </h3>
      {current ? (
        <ul className="card__list">
          {preview.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      ) : (
        <p className="card__text">{preview[0]}</p>
      )}
      {rest.length > 0 && (
        <details className="disclosure">
          <summary>
            {rest.length} more achievement{rest.length > 1 ? 's' : ''}
            <span className="sr-only"> at {role.company}</span>
          </summary>
          <ul className="card__list">
            {rest.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
};

const Experience = () => {
  const experience = getSectionData('experience');
  const gallery = useGalleryCursor(experience.imageSlot);

  return (
    <StageSection
      id="experience"
      image={gallery.image}
      aside={<NowPassingCard images={gallery.images} index={gallery.index} onPrev={gallery.prev} onNext={gallery.next} />}
    >
      <p className="eyebrow">{stageEyebrow('experience')}</p>
      <h2 className="stage__title" id="experience-title">
        {experience.headline}
      </h2>
      <ol className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {experience.experiences.map((role) => (
          <Role key={`${role.company}-${role.duration}`} role={role} />
        ))}
      </ol>
      <h3 className="eyebrow education__title" id="education-title">
        {experience.educationTitle}
      </h3>
      <ul className="stack" aria-labelledby="education-title" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {experience.education.map((e) => (
          <li key={e.degree} className="card glass">
            <div className="card__meta mono">
              <span>{e.dates}</span>
            </div>
            <h4 className="card__title">
              {e.degree} · {e.school}
            </h4>
            <p className="card__text">{e.note}</p>
          </li>
        ))}
      </ul>
    </StageSection>
  );
};

export default Experience;
