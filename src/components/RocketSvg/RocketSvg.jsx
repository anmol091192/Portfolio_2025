import { useId } from 'react';

/**
 * AK-01 as a static SVG: the approved mock's profile (viewBox 200 wide, hull
 * 0-470 tall, flame below to 700). It is the rocket of the static journey
 * (reduced motion, no WebGL) and the reference the 3D rocket is built from
 * (Phase 4 reuses these numbers in rocketProfile.js).
 *
 * flame: 'none' | 'idle' | 'liftoff' | 'deep'
 */
const FLAMES = {
  idle: { d: 'M80 468C84 496 94 520 100 540C106 520 116 496 120 468Z', stops: ['#fff6e0', '#ffc56b', '#ffc56b'] },
  liftoff: { d: 'M66 468C70 540 90 620 100 700C110 620 130 540 134 468Z', stops: ['#fff6e0', '#ffc56b', '#f0743a'] },
  deep: { d: 'M70 468C74 530 92 610 100 700C108 610 126 530 130 468Z', stops: ['#e6f2ff', '#7fb8ff', '#4d6bff'] },
};

const HULL = 'M100 0C142 58 152 120 152 180V410Q152 422 140 424H60Q48 422 48 410V180C48 120 58 58 100 0Z';
/** Grime streaks running down from the panel seams. */
const STREAKS = 'M66 181V214M83 181V232M131 181V206M141 181V226M58 301V336M118 301V330M135 301V352M74 381V404M126 381V410';

const RocketSvg = ({ flame = 'none', photo }) => {
  // Several rockets can be on the page at once; gradient ids must be unique.
  const uid = useId().replace(/:/g, '');
  const f = FLAMES[flame];

  return (
    <svg viewBox="0 0 200 700" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`hull${uid}`} x1="0" x2="1">
          <stop offset="0" stopColor="#9aa7c0" />
          <stop offset="0.35" stopColor="#f4f7fc" />
          <stop offset="0.6" stopColor="#ffffff" />
          <stop offset="1" stopColor="#8f9bb5" />
        </linearGradient>
        <linearGradient id={`fin${uid}`} x1="0" x2="1">
          <stop offset="0" stopColor="#14427c" />
          <stop offset="1" stopColor="#4da6ff" />
        </linearGradient>
        {f && (
          <linearGradient id={`flame${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={f.stops[0]} />
            <stop offset="0.3" stopColor={f.stops[1]} />
            <stop offset="0.7" stopColor={f.stops[2]} stopOpacity="0.7" />
            <stop offset="1" stopColor={f.stops[2]} stopOpacity="0" />
          </linearGradient>
        )}
        {/* Worn flight hardware: soot rising from the engine (matches the 3D hull finish). */}
        <linearGradient id={`soot${uid}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#1c1610" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#1c1610" stopOpacity="0.28" />
          <stop offset="1" stopColor="#1c1610" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`hullclip${uid}`}>
          <path d={HULL} />
        </clipPath>
        <clipPath id={`port${uid}`}>
          <circle cx="100" cy="230" r="39" />
        </clipPath>
      </defs>
      {f && <path d={f.d} fill={`url(#flame${uid})`} />}
      <path d="M52 330L6 440Q4 452 16 450L56 420Z M148 330L194 440Q196 452 184 450L144 420Z" fill={`url(#fin${uid})`} />
      <path d={HULL} fill={`url(#hull${uid})`} />
      <path d="M100 0C120 26 132 52 139 80H61C68 52 80 26 100 0Z" fill="#d8875a" />
      <path d="M61 80H139M50 180H150M48 300H152M48 380H152" stroke="#7d8aa6" strokeWidth="1" opacity="0.55" fill="none" />
      <g clipPath={`url(#hullclip${uid})`}>
        <path d={STREAKS} stroke="#50402f" strokeWidth="1.5" opacity="0.3" fill="none" />
        <rect x="48" y="300" width="104" height="124" fill={`url(#soot${uid})`} />
      </g>
      <rect x="48" y="318" width="104" height="22" fill="#1a5fb0" />
      <text x="100" y="334" textAnchor="middle" fontFamily="JetBrains Mono Variable, monospace" fontSize="12" fill="#e6edf7" letterSpacing="3">
        AK-01
      </text>
      <circle cx="100" cy="230" r="42" fill="#1b263b" stroke="#c8d3e6" strokeWidth="6" />
      {photo && (
        <image href={photo} x="61" y="191" width="78" height="78" clipPath={`url(#port${uid})`} preserveAspectRatio="xMidYMid slice" />
      )}
      <circle cx="100" cy="230" r="39" fill="none" stroke="#4da6ff" strokeWidth="2" />
      <path d="M96 360H104V440H96Z" fill="#14427c" />
      <path d="M64 424H136L130 446H70Z" fill="#3a4259" />
      <path d="M72 446H128L140 470H60Z" fill="#556079" />
    </svg>
  );
};

export default RocketSvg;
