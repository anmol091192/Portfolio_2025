import useJourneyReading from '../../hooks/useJourneyReading';
import { telemetry } from '../../journey/telemetry';

const sameReading = (a, b) => a.t === b.t && a.alt === b.alt && a.vel === b.vel;

/**
 * Decorative flight readout on the lift-off screen, from the pure
 * telemetry(p): zero on the pad, climbing as the visitor scrolls up, back to
 * zero on the way down. Hidden from assistive tech: the numbers are
 * flavour, not information.
 */
const TelemetryHud = ({ reading }) => {
  const live = useJourneyReading(telemetry, sameReading);
  const r = reading || live;
  return (
    <div className="telemetry glass mono" aria-hidden="true" data-telemetry>
      <p className="eyebrow" style={{ fontSize: 11 }}>
        Telemetry
      </p>
      <dl>
        <dt>T</dt>
        <dd data-field="t">{r.t}</dd>
        <dt>ALT</dt>
        <dd data-field="alt">{r.alt}</dd>
        <dt>VEL</dt>
        <dd data-field="vel">{r.vel}</dd>
      </dl>
    </div>
  );
};

export default TelemetryHud;
