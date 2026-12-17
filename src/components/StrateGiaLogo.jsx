import React from 'react';

// Iconic Architectural "S + G" Monogram integrated with a North-Star / Compass-Needle motif
// Symbolizes career direction, executive leverage, and calm warmth.
export function StrateGiaMonogram({ size = 38, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sgRoseGrad" x1="8" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9E2A5B" />
          <stop offset="100%" stopColor="#C84B7E" />
        </linearGradient>
        <linearGradient id="sgGoldGrad" x1="16" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F0D098" />
          <stop offset="50%" stopColor="#D4A359" />
          <stop offset="100%" stopColor="#B88337" />
        </linearGradient>
      </defs>

      {/* Architectural Rounded Crest */}
      <rect x="3" y="3" width="58" height="58" rx="16" fill="#14161F" />
      <rect x="4.5" y="4.5" width="55" height="55" rx="14.5" stroke="url(#sgGoldGrad)" strokeWidth="1.25" strokeOpacity="0.55" />

      {/* Subtle Compass Orbit Ring */}
      <circle cx="32" cy="32" r="21" stroke="url(#sgGoldGrad)" strokeWidth="0.9" strokeOpacity="0.32" strokeDasharray="2 3" />

      {/* Interlocking Architectural G Arc */}
      <path
        d="M44.5 22.5C41.8 18.6 37.3 16 32 16C23.2 16 16 23.2 16 32C16 40.8 23.2 48 32 48C40.1 48 46.8 42 47.8 34.2H35.5"
        stroke="url(#sgRoseGrad)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Interlocking S Curve */}
      <path
        d="M38.2 22.4C35.8 20.5 31.8 20.1 28.8 21.8C25.8 23.4 25.4 27.2 28.4 29.1L35.4 33.1C38.6 34.9 38.4 39.2 35.1 41.1C32.1 42.8 27.6 42.4 25.1 40.1"
        stroke="#FAF8F5"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* North-Star / Compass Needle Accent at Top-Right */}
      <path
        d="M47 11L48.7 15.3L53 17L48.7 18.7L47 23L45.3 18.7L41 17L45.3 15.3L47 11Z"
        fill="url(#sgGoldGrad)"
      />
    </svg>
  );
}

export function StrateGiaLogo({ compact = false, onClick = null }) {
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick || undefined}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: compact ? 9 : 11,
        background: 'transparent',
        border: 'none',
        padding: 0,
        textAlign: 'left',
        cursor: onClick ? 'pointer' : 'default',
      }}
    >
      <StrateGiaMonogram size={compact ? 34 : 40} />
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
        <div
          style={{
            fontFamily: "var(--font-display, 'Fraunces', 'Playfair Display', Georgia, serif)",
            fontSize: compact ? '1.18rem' : '1.38rem',
            fontWeight: 700,
            letterSpacing: '-0.025em',
            display: 'flex',
            alignItems: 'baseline',
          }}
        >
          <span style={{ color: '#14161F' }}>Strate</span>
          <span style={{ color: '#9E2A5B' }}>Gia</span>
        </div>
        <span
          style={{
            fontFamily: "var(--font-sans, 'Plus Jakarta Sans', sans-serif)",
            fontSize: compact ? '0.62rem' : '0.67rem',
            fontWeight: 700,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: '#B88337',
            marginTop: 2,
          }}
        >
          by Gia
        </span>
      </div>
    </Wrapper>
  );
}
