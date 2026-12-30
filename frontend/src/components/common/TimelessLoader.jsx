// TimelessLoader: bespoke liquid-arc SVG loader with fixed diagonal gradient and ambient glow

import { useEffect, useId, useState } from 'react';
import './TimelessLoader.css';

const SIZE_MAP = {
  xs: 18,
  sm: 26,
  md: 44,
  lg: 60,
  xl: 84,
};

function LiquidArcSvg({ px, uid }) {
  const gradId = `tl-liquid-grad-${uid}`;
  const glowId = `tl-liquid-glow-${uid}`;

  return (
    <svg
      className="tl-svg tl-liquid-svg"
      width={px}
      height={px}
      viewBox="0 0 64 64"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={gradId}
          gradientUnits="userSpaceOnUse"
          x1="10"
          y1="10"
          x2="54"
          y2="54"
        >
          <stop offset="0%" stopColor="#FF8A50" />
          <stop offset="50%" stopColor="#FF5722" />
          <stop offset="100%" stopColor="#E64A19" />
        </linearGradient>

        <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="blur" />
          <feOffset in="blur" dx="0" dy="1.5" result="offsetBlur" />
          <feComponentTransfer in="offsetBlur" result="softGlow">
            <feFuncA type="linear" slope="0.45" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode in="softGlow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g
        className="tl-liquid-group"
        filter={`url(#${glowId})`}
        style={{ '--tl-liquid-stroke': `url(#${gradId})` }}
      >
        <circle
          className="tl-liquid-arc tl-liquid-main"
          cx="32"
          cy="32"
          r="22"
          pathLength="100"
          fill="none"
          strokeWidth="7.4"
          strokeLinecap="round"
        />
        <circle
          className="tl-liquid-arc tl-liquid-pill-1"
          cx="32"
          cy="32"
          r="22"
          pathLength="100"
          fill="none"
          strokeWidth="7.4"
          strokeLinecap="round"
        />
        <circle
          className="tl-liquid-arc tl-liquid-pill-2"
          cx="32"
          cy="32"
          r="22"
          pathLength="100"
          fill="none"
          strokeWidth="7.4"
          strokeLinecap="round"
        />
        <circle
          className="tl-liquid-arc tl-liquid-pill-3"
          cx="32"
          cy="32"
          r="22"
          pathLength="100"
          fill="none"
          strokeWidth="7.4"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export default function TimelessLoader({
  size = 'md',
  tone = 'brand',
  speed = 'fast',
  paused = false,
  label = '',
  fullPage = false,
  section = false,
  inline = false,
  delayMs = 0,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const resolvedDelayMs = delayMs > 0 ? delayMs : fullPage || section ? 500 : 0;
  const [visible, setVisible] = useState(resolvedDelayMs <= 0);

  useEffect(() => {
    if (resolvedDelayMs <= 0) return undefined;
    const timer = setTimeout(() => setVisible(true), resolvedDelayMs);
    return () => clearTimeout(timer);
  }, [resolvedDelayMs]);

  if (!visible) {
    if (fullPage || section) {
      const placeholderClass = [
        'timeless-loader',
        fullPage ? 'is-full-page' : '',
        section ? 'is-section' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ');
      return <span className={placeholderClass} aria-hidden="true" />;
    }
    return null;
  }

  const px = typeof size === 'number' ? size : SIZE_MAP[size] || SIZE_MAP.md;

  const wrapClass = [
    'timeless-loader',
    `tone-${tone}`,
    `speed-${speed}`,
    paused ? 'is-paused' : '',
    fullPage ? 'is-full-page' : '',
    section ? 'is-section' : '',
    inline ? 'is-inline' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={wrapClass} role="status" aria-live="polite">
      <LiquidArcSvg px={px} uid={uid} />
      {label ? (
        <span className="timeless-loader-label">{label}</span>
      ) : (
        <span className="timeless-loader-sr-only">Loading</span>
      )}
    </span>
  );
}
