import { JOURNEY } from './config';
import { stopRange } from './ranges';

/**
 * The lift-off readout (pure, decorative). Zero on the pad, then mission
 * time, altitude and velocity climb with journey progress and never go
 * down. Strings are fixed-width so the HUD doesn't jitter as digits change.
 * Ignition is the take-off window's start (src/three/lib/liftoff.js
 * TAKEOFF.start; a test keeps the two equal).
 */
export const IGNITION_SP = 0.05;
const MISSION_SECONDS = 3599; // T+ 59:59 at the Singularity
const MAX_ALT_KM = 9999.9;
const MAX_VEL = 99999;

const ignitionP = (journey) => {
  const [a, b] = stopRange('home', journey);
  return a + (b - a) * IGNITION_SP;
};

export const telemetry = (p, journey = JOURNEY) => {
  const p0 = ignitionP(journey);
  const x = Number.isFinite(p) ? Math.min(1, Math.max(0, (p - p0) / (1 - p0))) : 0;
  const seconds = Math.round(MISSION_SECONDS * x);
  const alt = MAX_ALT_KM * x * x; // accelerates away from the ground
  const vel = Math.round(MAX_VEL * Math.sqrt(x) * x);
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return {
    seconds,
    altKm: alt,
    velKmh: vel,
    t: `T+ ${mm}:${ss}`,
    alt: `${alt.toFixed(1).padStart(6, ' ')} km`,
    vel: `${String(vel).padStart(5, ' ')} km/h`,
  };
};
