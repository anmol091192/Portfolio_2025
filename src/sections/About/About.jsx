import { getSectionData } from '../../data/usePortfolioData';
import { stageEyebrow } from '../../journey/flightPlan';
import StageSection from '../../components/Stage/Stage';
import NowPassingCard from '../../components/NowPassingCard/NowPassingCard';
import useGalleryCursor from '../../hooks/useGalleryCursor';

const About = () => {
  const about = getSectionData('about');
  const gallery = useGalleryCursor(about.imageSlot);

  return (
    <StageSection
      id="about"
      image={gallery.image}
      aside={<NowPassingCard images={gallery.images} index={gallery.index} onPrev={gallery.prev} onNext={gallery.next} />}
    >
      <p className="eyebrow">{stageEyebrow('about')}</p>
      <h2 className="stage__title" id="about-title">
        {about.headline}
      </h2>
      <p className="stage__lead">{about.subtitle}.</p>
      <p className="stage__body">{about.summary}</p>
      <ul className="metric-grid" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {about.metrics.map((m) => (
          <li key={m.label} className="metric glass">
            <div className="metric__value">{m.value}</div>
            <div className="metric__label">{m.label}</div>
          </li>
        ))}
      </ul>
      <ul className="chips" aria-label="Skills">
        {about.skills.map((skill) => (
          <li key={skill} className="chip">
            {skill}
          </li>
        ))}
      </ul>
    </StageSection>
  );
};

export default About;
