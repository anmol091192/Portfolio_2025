import { getSectionData } from '../../data/usePortfolioData';
import { stageEyebrow } from '../../journey/flightPlan';
import StageSection from '../../components/Stage/Stage';

/** Featured first, otherwise the content order. */
export const orderCertificates = (certs = []) => [...certs].sort((a, b) => Number(!!b.featured) - Number(!!a.featured));

const formatIssued = (date) =>
  date ? new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', timeZone: 'UTC' }) : '';

const CertActions = ({ cert }) => (
  <div className="card__actions">
    {cert.certificatePdf && (
      <a className="btn btn--ghost btn--small" href={cert.certificatePdf} target="_blank" rel="noopener noreferrer">
        View PDF<span className="sr-only">: {cert.name}</span>
      </a>
    )}
    {cert.credentialUrl && (
      <a className="btn btn--ghost btn--small" href={cert.credentialUrl} target="_blank" rel="noopener noreferrer">
        Credential<span className="sr-only">: {cert.name}</span>
      </a>
    )}
  </div>
);

const SceneCaption = ({ caption }) => (
  <aside className="now-passing glass glass--strong" aria-label={caption.eyebrow}>
    <p className="eyebrow">{caption.eyebrow}</p>
    <p className="now-passing__title" style={{ margin: '6px 0 0' }}>
      {caption.title}
    </p>
    <p className="now-passing__caption">{caption.text}</p>
    {caption.source && (
      <p className="now-passing__credit">
        <a href={caption.source.url} target="_blank" rel="noopener noreferrer">
          {caption.source.label}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    )}
  </aside>
);

const Certificates = () => {
  const data = getSectionData('certificates');
  const certs = orderCertificates(data.certifications);

  return (
    <StageSection id="certificates" flame="deep" aside={<SceneCaption caption={data.sceneCaption} />}>
      <p className="eyebrow">{stageEyebrow('certificates')}</p>
      <h2 className="stage__title" id="certificates-title">
        {data.headline}
      </h2>
      <p className="stage__body">{data.description}</p>
      <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {certs.map((cert) =>
          cert.featured ? (
            <li key={cert.name} className="card glass card--featured" data-featured>
              <div className="card__meta mono">
                <span>Specialization · {cert.issuer}</span>
              </div>
              <h3 className="card__title">{cert.name}</h3>
              <p className="card__text">{cert.description}</p>
              <ul className="chips" aria-label={`${cert.name} skills`} style={{ marginTop: 12 }}>
                {cert.skills.slice(0, 8).map((s) => (
                  <li key={s} className="chip">
                    {s}
                  </li>
                ))}
              </ul>
              <CertActions cert={cert} />
            </li>
          ) : (
            <li key={cert.name} className="card glass">
              <div className="card__meta mono">
                <span>{cert.issuer}</span>
                <span>{formatIssued(cert.issueDate)}</span>
              </div>
              <h3 className="card__title">{cert.name}</h3>
              <CertActions cert={cert} />
            </li>
          )
        )}
      </ul>
    </StageSection>
  );
};

export default Certificates;
