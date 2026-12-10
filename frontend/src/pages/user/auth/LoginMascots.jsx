// Renders the animated SVG robot mascot panel shown beside auth forms. Its

import './LoginPage.css';

// --- Component Props & Mood Status ---
export function SplitStudioBotPanel({
  mood = 'idle',
  subtitle = 'Smart robotics marketplace access',
}) {
  const statusText =
    mood === 'privacy'
      ? 'Visor shielded while typing password'
      : mood === 'peek'
        ? 'Password visibility enabled'
        : mood === 'error'
          ? 'Please check highlighted fields'
          : subtitle;

  // --- UI Render (JSX) ---
  return (
    <aside className={`split-bot-panel mood-${mood}`} aria-hidden="true">
      <div className="split-bot-visual">
        <svg className="split-bot-svg" viewBox="0 0 220 220">
          <defs>
            <radialGradient id="splitBotShell" cx="35%" cy="25%" r="75%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="65%" stopColor="#e5e7eb" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </radialGradient>
            <linearGradient id="splitBotOrange" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff7a47" />
              <stop offset="100%" stopColor="#ea4c14" />
            </linearGradient>
          </defs>

          {/* Minimal Orbit Telemetry Rings */}
          <circle
            cx="110"
            cy="112"
            r="86"
            fill="none"
            stroke="rgba(255, 87, 34, 0.2)"
            strokeWidth="1.5"
            strokeDasharray="6 8"
            className="split-bot-orbit"
          />
          <circle
            cx="110"
            cy="112"
            r="72"
            fill="none"
            stroke="rgba(15, 23, 42, 0.08)"
            strokeWidth="1"
            strokeDasharray="22 12"
            className="split-bot-orbit-rev"
          />

          <g className="split-bot-float">
            {/* Soft Ground Shadow */}
            <ellipse cx="110" cy="194" rx="38" ry="7" fill="rgba(15, 23, 42, 0.09)" />

            {/* Torso */}
            <rect x="82" y="138" width="56" height="42" rx="20" fill="url(#splitBotShell)" />
            <rect x="97" y="148" width="26" height="16" rx="8" fill="url(#splitBotOrange)" />

            {/* Waving Left Arm */}
            <g className="split-bot-wave">
              <rect
                x="46"
                y="128"
                width="18"
                height="36"
                rx="9"
                transform="rotate(24 55 146)"
                fill="url(#splitBotShell)"
              />
              <circle cx="47" cy="126" r="7" fill="url(#splitBotOrange)" />
            </g>

            {/* Right Arm */}
            <rect
              x="148"
              y="138"
              width="16"
              height="34"
              rx="8"
              transform="rotate(-14 156 155)"
              fill="url(#splitBotShell)"
            />

            {/* Antenna */}
            <line
              x1="110"
              y1="54"
              x2="110"
              y2="34"
              stroke="#94a3b8"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="110" cy="31" r="6" fill="url(#splitBotOrange)" />

            {/* Ear Pods */}
            <rect x="52" y="84" width="14" height="32" rx="7" fill="url(#splitBotOrange)" />
            <rect x="154" y="84" width="14" height="32" rx="7" fill="url(#splitBotOrange)" />

            {/* Head Shell */}
            <rect x="62" y="54" width="96" height="82" rx="30" fill="url(#splitBotShell)" />

            {/* Dark Visor */}
            <rect x="70" y="64" width="80" height="62" rx="22" fill="#0f172a" />
            <path
              d="M80 72 C98 67, 124 67, 140 74 C126 80, 96 81, 80 76 Z"
              fill="rgba(255, 255, 255, 0.1)"
            />

            {/* Interactive Visor Face */}
            <g className="split-bot-eyes-track">
              {(mood === 'idle' || mood === 'typing') && (
                <>
                  <g className="split-bot-blink">
                    <rect x="85" y="86" width="16" height="20" rx="8" fill="#38bdf8" />
                    <rect x="119" y="86" width="16" height="20" rx="8" fill="#38bdf8" />
                    <circle cx="90" cy="91" r="2.5" fill="#e0f2fe" />
                    <circle cx="124" cy="91" r="2.5" fill="#e0f2fe" />
                  </g>
                  <path
                    d="M101 113 Q110 119 119 113"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </>
              )}

              {mood === 'privacy' && (
                <>
                  <path
                    d="M84 96 Q94 103 104 96"
                    fill="none"
                    stroke="#ff7847"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M116 96 Q126 103 136 96"
                    fill="none"
                    stroke="#ff7847"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <rect
                    x="74"
                    y="84"
                    width="72"
                    height="24"
                    rx="12"
                    fill="rgba(255, 87, 34, 0.14)"
                    stroke="#ff5722"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                </>
              )}

              {mood === 'peek' && (
                <>
                  <line
                    x1="84"
                    y1="96"
                    x2="102"
                    y2="96"
                    stroke="#38bdf8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <circle cx="126" cy="95" r="8" fill="#38bdf8" />
                  <circle cx="124" cy="92" r="2.6" fill="#e0f2fe" />
                </>
              )}

              {mood === 'happy' && (
                <>
                  <path
                    d="M84 98 Q94 84 104 98"
                    fill="none"
                    stroke="#4ade80"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M116 98 Q126 84 136 98"
                    fill="none"
                    stroke="#4ade80"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M100 112 Q110 120 120 112"
                    fill="none"
                    stroke="#4ade80"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </>
              )}

              {mood === 'error' && (
                <>
                  <circle cx="93" cy="95" r="7.5" fill="none" stroke="#fb923c" strokeWidth="3.4" />
                  <circle cx="127" cy="95" r="7.5" fill="none" stroke="#fb923c" strokeWidth="3.4" />
                  <path
                    d="M100 114 Q105 110 110 114 T120 114"
                    fill="none"
                    stroke="#fb923c"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </>
              )}
            </g>
          </g>
        </svg>
      </div>

      <div className="split-bot-meta">
        <div className="split-bot-badge">
          Mobifys.store
        </div>
        <p className="split-bot-status">{statusText}</p>
      </div>
    </aside>
  );
}
