// File: src/hooks/useActiveSection.js
import { useEffect, useState } from 'react';

/**
 * Narrative/ascent order of sections (home is the start of the journey,
 * contact is the end). This is the single source of truth for section
 * ordering across the app — do not redefine this list elsewhere. Where the
 * reverse (DOM/page top-to-bottom) order is needed, derive it with
 * `SECTION_ORDER.slice().reverse()`.
 */
export const SECTION_ORDER = ['home', 'about', 'experience', 'projects', 'certificates', 'contact'];

/**
 * Single source of truth for "what section is currently active/in view".
 *
 * Replaces two previously-separate, occasionally-inconsistent mechanisms:
 * the old pill nav's own local IntersectionObserver state, and App.js's
 * separate storage-backed section-index counter used to drive the
 * rocket's "next section" navigation.
 */
const useActiveSection = () => {
  const [activeId, setActiveId] = useState('home');

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        });
      },
      { threshold: 0.6 }
    );

    SECTION_ORDER.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  return activeId;
};

export default useActiveSection;
