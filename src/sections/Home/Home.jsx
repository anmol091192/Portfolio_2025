import { getPersonalInfo, getSectionData } from '../../data/usePortfolioData';
import { getStop } from '../../journey/selectors';
import { flightPlan, stageEyebrow } from '../../journey/flightPlan';
import { StageRocket } from '../../components/Stage/Stage';
import TelemetryHud from '../../components/TelemetryHud/TelemetryHud';
import { scrollToSection } from '../../utils/scrollToSection';

/** Static launch-pad scenery: dusk sky, stars, glow, tower and ground. */
const PadScenery = () => (
  <div className="stage__backdrop scene--pad" aria-hidden="true" data-backdrop="earth">
    <div className="scene-stars" />
    <div className="scene__glow" />
    <svg className="scene__tower" viewBox="0 0 30 360" preserveAspectRatio="xMidYMax meet">
      <path d="M3 0V360M27 0V360M3 0L27 36L3 72L27 108L3 144L27 180L3 216L27 252L3 288L27 324L3 360" stroke="#1e2a40" strokeWidth="3" fill="none" />
    </svg>
    <svg className="scene__ground" viewBox="0 0 1280 120" preserveAspectRatio="none">
      <path d="M0 22Q640 -6 1280 22V120H0Z" fill="#05080f" />
    </svg>
  </div>
);

const LiftoffScenery = () => (
  <div className="stage__backdrop scene--liftoff" aria-hidden="true" data-backdrop="earth">
    <div className="scene-stars" />
    <div className="scene__smoke" style={{ left: '26%', bottom: '-6%', width: '16%', aspectRatio: 1 }} />
    <div className="scene__smoke" style={{ left: '34%', bottom: '-10%', width: '18%', aspectRatio: 1 }} />
    <svg className="scene__ground" viewBox="0 0 1280 60" preserveAspectRatio="none" style={{ height: 60 }}>
      <path d="M0 30Q640 0 1280 30V60H0Z" fill="#05080f" />
    </svg>
  </div>
);

/**
 * Home is two screens. In the DOM (top to bottom) the lift-off screen comes
 * first and the launch pad last, because the visitor starts at the bottom
 * and scrolls up. The pad carries data-landing, so the initial load, the
 * rail's EARTH stop and "Relaunch from Earth" all land on it.
 */
const Home = () => {
  const home = getSectionData('home');
  const personal = getPersonalInfo();
  const stop = getStop('home');
  const plan = flightPlan();

  return (
    <section id="home" className="stage--home" data-scene="earth" data-accent="blue" aria-labelledby="home-title">
      <div id="liftoff" className="home__screen">
        <LiftoffScenery />
        {/* Only shown over the 3D scene (journey.css): it keeps the flight
            plan readable when the next stop's photo fades in behind it. */}
        <div className="stage__scrim home__scrim" aria-hidden="true" />
        <StageRocket anchor={stop.liftoff} mobile={stop.mobile} flame="liftoff" />
        <TelemetryHud />
        <div className="home__liftoff-panel">
          <p className="eyebrow">{stageEyebrow('home')}</p>
          <h2 className="stage__title" id="flight-plan-title">
            {home.flightPlan.title}
          </h2>
          <p className="stage__body">{home.flightPlan.intro}</p>
          <ol className="flight-plan" aria-labelledby="flight-plan-title">
            {plan.map((s) => (
              <li key={s.id}>
                <span>
                  {s.number} · {s.name}
                </span>
                <span className="flight-plan__dest mono" data-accent={s.accent}>
                  {s.destination}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div id="launch-pad" className="home__screen" data-landing>
        <PadScenery />
        <StageRocket anchor={stop.rocket} mobile={stop.mobile} flame="idle" />
        <p className="home__commander mono" aria-hidden="true">
          {home.commander[0].toUpperCase()}
          <br />
          <strong>{home.commander[1].toUpperCase()}</strong>
        </p>
        <div className="home__pad-panel">
          <p className="eyebrow">{home.eyebrow}</p>
          <h1 className="home__name" id="home-title">
            {home.title}
          </h1>
          <p className="home__title">{personal.title}</p>
          <p className="home__tagline">{home.tagLine}</p>
          <ul className="metric-grid" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {home.highlights.map((h) => (
              <li key={h.value} className="metric glass">
                <div className="metric__value">{h.value}</div>
                <div className="metric__label">{h.label}</div>
              </li>
            ))}
          </ul>
          <div className="home__actions">
            <button type="button" className="btn btn--primary" onClick={() => scrollToSection('liftoff')}>
              {home.ctaIgnite} <span aria-hidden="true">↑</span>
            </button>
            <a className="btn btn--ghost" href={personal.resume} download>
              {home.ctaResume}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Home;
