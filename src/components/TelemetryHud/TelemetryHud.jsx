/**
 * Decorative flight readout on the lift-off screen. Hidden from assistive
 * tech: the numbers are flavour, not information. Phase 5 feeds it from the
 * pure telemetry(p); until then it shows the lift-off frame of the mock.
 */
const TelemetryHud = ({ t = 'T+ 00:06', alt = '1.8 km', vel = '312 km/h' }) => (
  <div className="telemetry glass mono" aria-hidden="true" data-telemetry>
    <p className="eyebrow" style={{ fontSize: 11 }}>
      Telemetry
    </p>
    <dl>
      <dt>T</dt>
      <dd data-field="t">{t}</dd>
      <dt>ALT</dt>
      <dd data-field="alt">{alt}</dd>
      <dt>VEL</dt>
      <dd data-field="vel">{vel}</dd>
    </dl>
  </div>
);

export default TelemetryHud;
