import { getSectionData } from '../../data/usePortfolioData';
import { stageEyebrow } from '../../journey/flightPlan';
import StageSection from '../../components/Stage/Stage';
import NowPassingCard from '../../components/NowPassingCard/NowPassingCard';
import AppCard from '../../components/AppCard/AppCard';
import useGalleryCursor from '../../hooks/useGalleryCursor';

/** Live Apps: the last stop in normal space before the black hole. */
const Apps = () => {
  const apps = getSectionData('apps');
  const gallery = useGalleryCursor(apps.imageSlot);

  return (
    <StageSection
      id="apps"
      image={gallery.image}
      flame="deep"
      aside={<NowPassingCard images={gallery.images} index={gallery.index} onPrev={gallery.prev} onNext={gallery.next} />}
    >
      <p className="eyebrow">{stageEyebrow('apps')}</p>
      <h2 className="stage__title" id="apps-title">
        {apps.title}
      </h2>
      <p className="stage__lead">{apps.subtitle}</p>
      <ul className="grid-2" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {apps.items.map((app) => (
          <AppCard key={app.id} app={app} launchLabel={apps.launchLabel} />
        ))}
      </ul>
      <p className="note">{apps.privateSourceNote}</p>
    </StageSection>
  );
};

export default Apps;
