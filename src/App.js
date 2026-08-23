// File: src/App.js
import React, { useEffect } from 'react';
import './App.css';

import Contact from './sections/Contact/Contact';
import Certificates from './sections/Certificates/Certificates';
import Projects from './sections/Projects/Projects';
import Experience from './sections/Experience/Experience';
import About from './sections/About/About';
import Home from './sections/Home/Home';
import AltitudeGauge from './components/AltitudeGauge/AltitudeGauge';

function App() {
  useEffect(() => {
    // Wait for all sections to render and then scroll to home
    const scrollToHome = () => {
      // Force a reflow to ensure all sections are rendered
      // eslint-disable-next-line no-unused-expressions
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
    setTimeout(scrollToHome, 100); // Backup call with shorter delay
  }, []);

  return (
    <>
      <AltitudeGauge />

      <Contact />
      <Certificates />
      <Projects />
      <Experience />
      <About />
      <Home />
    </>
  );
}

export default App;