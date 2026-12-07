// File: src/App.js
import { useEffect } from 'react';
import './App.css';

import Contact from './sections/Contact/Contact';
import Certificates from './sections/Certificates/Certificates';
import Projects from './sections/Projects/Projects';
import Experience from './sections/Experience/Experience';
import About from './sections/About/About';
import Home from './sections/Home/Home';
import AltitudeGauge from './components/AltitudeGauge/AltitudeGauge';
import { getPersonalInfo } from './data/usePortfolioData';
import { SECTION_ORDER } from './hooks/useActiveSection';

// Section components by id. The page renders whichever SECTION_ORDER ids
// have a component, so a stop added to the journey before its section
// exists (e.g. 'apps' in Phase 1) is simply skipped everywhere.
const SECTIONS = {
  home: Home,
  about: About,
  experience: Experience,
  projects: Projects,
  certificates: Certificates,
  contact: Contact,
};

/** Rendered section ids in narrative order. */
export const RENDERED_SECTIONS = SECTION_ORDER.filter((id) => SECTIONS[id]);

function App() {
  useEffect(() => {
    // Wait for all sections to render and then scroll to home
    const scrollToHome = () => {
      // Force a reflow to ensure all sections are rendered
       
      document.body.offsetHeight; // Force reflow
      
      const home = document.getElementById('home');

      // Always scroll to home section, regardless of page scrollability
      if (home) {
        // Scroll immediately to prevent any flash of other sections
        home.scrollIntoView({ behavior: 'instant', block: 'start' });

        // Force scroll position to ensure we're at the right place
        window.scrollTo(0, home.offsetTop);

        setTimeout(() => {
          // Re-enable smooth scrolling after initial positioning
          document.documentElement.style.scrollBehavior = 'smooth';

          // Force a scroll event to ensure proper section detection
          window.dispatchEvent(new Event('scroll'));
        }, 50); // Reduced delay from 100ms to 50ms
      }
    };

    // Call immediately and also with a small delay to ensure it works
    scrollToHome();
    const backup = setTimeout(scrollToHome, 100); // Backup call with shorter delay

    // Web fonts swap in after first paint and change the sections' heights,
    // which moves #home. On a slow device that happens after both calls
    // above, leaving the visitor parked part-way up the page (e2e caught it
    // 20px off under load, even after document.fonts.ready had resolved).
    // So, while the page settles, re-anchor whenever <main> changes size,
    // and stop as soon as the visitor does anything or after a few seconds.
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
      observer = new ResizeObserver(() => scrollToHome());
      observer.observe(main);
      events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    }
    const settleTimer = setTimeout(stop, SETTLE_MS);

    return () => {
      clearTimeout(backup);
      clearTimeout(settleTimer);
      stop();
    };
  }, []);

  const personalInfo = getPersonalInfo();

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:bg-space-blue-600 focus:text-white focus:px-4 focus:py-2 focus:rounded-lg"
      >
        Skip to content
      </a>

      <AltitudeGauge sectionIds={RENDERED_SECTIONS} />

      {/* Bottom-up: the DOM runs top-to-bottom, the reverse of the journey. */}
      <main id="main-content">
        {RENDERED_SECTIONS.slice()
          .reverse()
          .map((id) => {
            const Section = SECTIONS[id];
            return <Section key={id} />;
          })}
      </main>

      {/* Solid navy, not translucent black: the footer sits on the bare
          (white) body, so bg-black/40 rendered as #999 and failed contrast. */}
      <footer className="bg-[#05080F] text-gray-300 py-6 px-4 text-center border-t border-white/10">
        <p className="text-sm">
          © {new Date().getFullYear()} {personalInfo.name}
        </p>
        <div className="mt-2 flex items-center justify-center gap-4 text-sm">
          <a
            href={personalInfo.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="text-space-blue-300 hover:text-white transition-colors duration-300"
          >
            LinkedIn
          </a>
          <a
            href={personalInfo.github}
            target="_blank"
            rel="noopener noreferrer"
            className="text-space-blue-300 hover:text-white transition-colors duration-300"
          >
            GitHub
          </a>
        </div>
      </footer>
    </>
  );
}

export default App;