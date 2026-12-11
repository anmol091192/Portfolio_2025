import { useEffect, useState } from 'react';
import './styles/journey.css';

import Contact from './sections/Contact/Contact';
import Certificates from './sections/Certificates/Certificates';
import Apps from './sections/Apps/Apps';
import Projects from './sections/Projects/Projects';
import Experience from './sections/Experience/Experience';
import About from './sections/About/About';
import Home from './sections/Home/Home';
import MissionRail from './components/MissionRail/MissionRail';
import { getPersonalInfo, getSectionData } from './data/usePortfolioData';
import { SECTION_ORDER } from './hooks/useActiveSection';
import { scrollToSection } from './utils/scrollToSection';
import { measureLayout } from './journey/layout';
import { scrollForProgress, stopSpans } from './three/lib/progress';
import { readTestHooks, TEST_HOOKS_ENABLED } from './three/lib/testHooks';
import JourneyCanvasMount from './three/JourneyCanvasMount';
import DebugOverlay from './components/DebugOverlay/DebugOverlay';
import SingularityFlash from './components/SingularityFlash/SingularityFlash';
import GameLauncher from './game/GameLauncher';

/** Section component per journey stop. Every SECTION_ORDER id must have one. */
const SECTIONS = {
  home: Home,
  about: About,
  experience: Experience,
  projects: Projects,
  apps: Apps,
  certificates: Certificates,
  contact: Contact,
};

/** Rendered section ids in narrative order (all of SECTION_ORDER). */
export const RENDERED_SECTIONS = SECTION_ORDER.filter((id) => SECTIONS[id]);

/**
 * Lands the visitor on the launch pad (the bottom of the page) and keeps
 * them there while the page settles. In dev and e2e builds `?p=` lands on
 * that journey progress instead (plan §5), through the same re-anchoring,
 * so the two never fight. Web fonts and lazy images change the
 * sections' heights after first paint, which moves the launch pad; so we
 * re-anchor whenever <main> changes size, and stop as soon as the visitor
 * does anything or after SETTLE_MS.
 */
function useLandOnLaunchPad() {
  useEffect(() => {
    const { p } = readTestHooks(window.location.search, TEST_HOOKS_ENABLED);
    const land = () => {
      if (p === null) return scrollToSection('home', { instant: true });
      const vh = window.innerHeight;
      const top = scrollForProgress(p, vh, stopSpans(measureLayout(), vh));
      window.scrollTo({ top, left: 0, behavior: 'auto' });
      return top;
    };
    land();

    const SETTLE_MS = 15000;
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const main = document.getElementById('main-content');
    let observer = null;
    const stop = () => {
      observer?.disconnect();
      observer = null;
      events.forEach((e) => window.removeEventListener(e, stop));
    };
    if (main && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(land);
      observer.observe(main);
      events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    }
    const settleTimer = setTimeout(stop, SETTLE_MS);

    return () => {
      clearTimeout(settleTimer);
      stop();
    };
  }, []);
}

function App() {
  useLandOnLaunchPad();
  const [debug] = useState(() => readTestHooks(window.location.search, TEST_HOOKS_ENABLED).debug);
  const personalInfo = getPersonalInfo();
  const links = getSectionData('contact').links;

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <JourneyCanvasMount />
      <SingularityFlash />
      {debug && <DebugOverlay />}
      <MissionRail />
      <GameLauncher />

      {/* Bottom-up: the DOM runs top-to-bottom, the reverse of the journey. */}
      <main id="main-content">
        {RENDERED_SECTIONS.slice()
          .reverse()
          .map((id) => {
            const Section = SECTIONS[id];
            return <Section key={id} />;
          })}
      </main>

      <footer className="site-footer">
        <p>
          © {new Date().getFullYear()} {personalInfo.name}
        </p>
        <p className="site-footer__links">
          <a href={`mailto:${personalInfo.email}`}>{links.email}</a>
          <a href={personalInfo.linkedin} target="_blank" rel="noopener noreferrer">
            {links.linkedin}
          </a>
          <a href={personalInfo.github} target="_blank" rel="noopener noreferrer">
            {links.github}
          </a>
        </p>
      </footer>
    </>
  );
}

export default App;
