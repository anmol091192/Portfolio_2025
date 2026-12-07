import { getSectionData } from '../../data/usePortfolioData';
import { stageEyebrow } from '../../journey/flightPlan';
import StageSection from '../../components/Stage/Stage';
import NowPassingCard from '../../components/NowPassingCard/NowPassingCard';
import useGalleryCursor from '../../hooks/useGalleryCursor';

const ProjectCard = ({ project }) => (
  <li className="card glass" style={{ display: 'flex', flexDirection: 'column' }}>
    <h3 className="card__title">{project.name}</h3>
    <p className="card__text">{project.description}</p>
    {project.techStack?.length > 0 && (
      <ul className="chips" aria-label={`${project.name} tech stack`} style={{ marginTop: 12 }}>
        {project.techStack.map((t) => (
          <li key={t} className="chip">
            {t}
          </li>
        ))}
      </ul>
    )}
    {project.features?.length > 0 && (
      <details className="disclosure">
        <summary>
          Key features ({project.features.length})<span className="sr-only"> of {project.name}</span>
        </summary>
        <ul className="card__list">
          {project.features.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </details>
    )}
    <div className="card__actions" style={{ marginTop: 'auto', paddingTop: 14 }}>
      {project.githubUrl && (
        <a className="btn btn--ghost btn--small" href={project.githubUrl} target="_blank" rel="noopener noreferrer">
          GitHub<span className="sr-only">: {project.name}</span>
        </a>
      )}
      {project.deploymentUrl && (
        <a className="btn btn--primary btn--small" href={project.deploymentUrl} target="_blank" rel="noopener noreferrer">
          Live demo<span className="sr-only">: {project.name}</span>
        </a>
      )}
    </div>
  </li>
);

const Projects = () => {
  const projects = getSectionData('projects');
  const gallery = useGalleryCursor(projects.imageSlot);

  return (
    <StageSection
      id="projects"
      image={gallery.image}
      aside={<NowPassingCard images={gallery.images} index={gallery.index} onPrev={gallery.prev} onNext={gallery.next} />}
    >
      <p className="eyebrow">{stageEyebrow('projects')}</p>
      <h2 className="stage__title" id="projects-title">
        {projects.headline}
      </h2>
      <ul className="grid-2" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {projects.projects.map((p) => (
          <ProjectCard key={p.name} project={p} />
        ))}
      </ul>
    </StageSection>
  );
};

export default Projects;
