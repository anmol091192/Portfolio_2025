import useActiveSection from '../../hooks/useActiveSection';
import { JOURNEY } from '../../journey/config';
import { scrollToSection } from '../../utils/scrollToSection';
import { stopName } from '../../journey/stopName';

/**
 * The mission rail (replaces AltitudeGauge): one stop per JOURNEY entry, in
 * narrative order left to right. Done stops are filled, the current stop is
 * white, and the line fills up to it. On phones the same nav becomes a top
 * bar (current stop name + dots). Each stop is named by stopName.
 *
 * Native <button>s give Enter/Space and focus for free; each has a 44px hit
 * area around a 16px dot.
 */
const MissionRail = ({ stops = JOURNEY, onNavigate = scrollToSection }) => {
  const activeId = useActiveSection();
  const activeIndex = Math.max(0, stops.findIndex((s) => s.id === activeId));
  const active = stops[activeIndex];
  const pct = (i) => (stops.length > 1 ? (i / (stops.length - 1)) * 100 : 0);

  return (
    <nav aria-label="Journey" className="rail" data-accent={active.accent}>
      <p className="rail__current" aria-hidden="true">
        {String(activeIndex + 1).padStart(2, '0')} / {String(stops.length).padStart(2, '0')} · {active.name}
      </p>
      <div className="rail__track" aria-hidden="true">
        <div className="rail__fill" style={{ width: `${pct(activeIndex)}%` }} />
      </div>
      <ol className="rail__stops">
        {stops.map((stop, i) => {
          const state = i < activeIndex ? 'done' : i === activeIndex ? 'current' : 'todo';
          return (
            <li key={stop.id} className="rail__stop" style={{ left: `${pct(i)}%` }}>
              <button
                type="button"
                className="rail__btn"
                data-state={state}
                aria-label={stopName(stop)}
                aria-current={state === 'current' ? 'step' : undefined}
                onClick={() => onNavigate(stop.id)}
              >
                <span className="rail__dot" aria-hidden="true" />
                <span className="rail__label">{stop.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default MissionRail;
