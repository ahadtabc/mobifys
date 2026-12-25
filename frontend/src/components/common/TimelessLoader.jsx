// TimelessLoader: 20 logo-free, timeless geometric loop loader variants

import { useEffect, useState } from 'react';
import { getTimelessVariant } from './timelessLoader/timelessLoaderVariants';
import './TimelessLoader.css';

const SIZE_MAP = {
  xs: 18,
  sm: 26,
  md: 42,
  lg: 58,
  xl: 80,
};

function renderLoaderVisual(variantId, px) {
  switch (variantId) {
    case 'swiss-arc':
      return (
        <svg className="tl-svg" width={px} height={px} viewBox="0 0 48 48" aria-hidden="true">
          <circle className="tl-track" cx="24" cy="24" r="19" fill="none" strokeWidth="3.2" />
          <circle
            className="tl-swiss-arc"
            cx="24"
            cy="24"
            r="19"
            fill="none"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'dual-orbit':
      return (
        <svg className="tl-svg" width={px} height={px} viewBox="0 0 48 48" aria-hidden="true">
          <circle className="tl-track" cx="24" cy="24" r="19" fill="none" strokeWidth="2.4" />
          <circle
            className="tl-dual-outer"
            cx="24"
            cy="24"
            r="19"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="46 74"
          />
          <circle
            className="tl-dual-inner"
            cx="24"
            cy="24"
            r="12"
            fill="none"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeDasharray="30 48"
          />
        </svg>
      );

    case 'eclipse-ring':
      return (
        <svg className="tl-svg" width={px} height={px} viewBox="0 0 48 48" aria-hidden="true">
          <circle className="tl-track" cx="24" cy="24" r="18" fill="none" strokeWidth="2.4" />
          <g className="tl-spin-linear">
            <circle className="tl-fill" cx="24" cy="6" r="3.6" />
          </g>
        </svg>
      );

    case 'pulse-ripple':
      return (
        <svg className="tl-svg" width={px} height={px} viewBox="0 0 48 48" aria-hidden="true">
          <circle className="tl-ripple tl-ripple-1" cx="24" cy="24" r="18" fill="none" strokeWidth="2.5" />
          <circle className="tl-ripple tl-ripple-2" cx="24" cy="24" r="18" fill="none" strokeWidth="2.5" />
          <circle className="tl-ripple tl-ripple-3" cx="24" cy="24" r="18" fill="none" strokeWidth="2.5" />
        </svg>
      );

    case 'newton-dots':
      return (
        <span className="tl-dots-row" style={{ '--tl-size': `${px}px` }} aria-hidden="true">
          <span className="tl-dot tl-dot-1" />
          <span className="tl-dot tl-dot-2" />
          <span className="tl-dot tl-dot-3" />
        </span>
      );

    case 'infinity-trace':
      return (
        <svg className="tl-svg" width={px * 1.25} height={px} viewBox="0 0 64 40" aria-hidden="true">
          <path
            className="tl-track"
            d="M16 20c0-6.5 5-11 10.5-11 6.5 0 9.5 11 16 11C48 20 53 15.5 53 20s-5 11-10.5 11c-6.5 0-9.5-11-16-11C21 20 16 24.5 16 20z"
            fill="none"
            strokeWidth="3"
          />
          <path
            className="tl-infinity-path"
            d="M16 20c0-6.5 5-11 10.5-11 6.5 0 9.5 11 16 11C48 20 53 15.5 53 20s-5 11-10.5 11c-6.5 0-9.5-11-16-11C21 20 16 24.5 16 20z"
            fill="none"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'gyro-rings':
      return (
        <span className="tl-gyro-box" style={{ width: px, height: px }} aria-hidden="true">
          <span className="tl-gyro-ring tl-gyro-1" />
          <span className="tl-gyro-ring tl-gyro-2" />
          <span className="tl-gyro-ring tl-gyro-3" />
        </span>
      );

    case 'pendulum-arc':
      return (
        <svg className="tl-svg" width={px} height={px} viewBox="0 0 48 48" aria-hidden="true">
          <path
            className="tl-track"
            d="M 8 28 A 16 16 0 0 0 40 28"
            fill="none"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <g className="tl-pendulum-arm">
            <line className="tl-stroke" x1="24" y1="10" x2="24" y2="33" strokeWidth="2.6" strokeLinecap="round" />
            <circle className="tl-fill" cx="24" cy="34" r="4.5" />
          </g>
        </svg>
      );

    case 'equalizer-bars':
      return (
        <span className="tl-bars-row" style={{ height: px, width: px }} aria-hidden="true">
          <span className="tl-bar tl-bar-1" />
          <span className="tl-bar tl-bar-2" />
          <span className="tl-bar tl-bar-3" />
          <span className="tl-bar tl-bar-4" />
          <span className="tl-bar tl-bar-5" />
        </span>
      );

    case 'square-morph':
      return (
        <span className="tl-morph-box" style={{ width: px, height: px }} aria-hidden="true">
          <span className="tl-morph-shape" />
        </span>
      );

    case 'orbital-trio':
      return (
        <svg className="tl-svg" width={px} height={px} viewBox="0 0 48 48" aria-hidden="true">
          <circle className="tl-fill tl-core-soft" cx="24" cy="24" r="4" />
          <g className="tl-spin-linear">
            <circle className="tl-fill" cx="24" cy="7" r="3.2" />
            <circle className="tl-fill" cx="38.7" cy="32.5" r="3.2" opacity="0.72" />
            <circle className="tl-fill" cx="9.3" cy="32.5" r="3.2" opacity="0.44" />
          </g>
        </svg>
      );

    case 'breathing-halo':
      return (
        <span className="tl-halo-box" style={{ width: px, height: px }} aria-hidden="true">
          <span className="tl-halo-ring" />
          <span className="tl-halo-core" />
        </span>
      );

    case 'radar-sweep':
      return (
        <span className="tl-radar-box" style={{ width: px, height: px }} aria-hidden="true">
          <span className="tl-radar-sweep" />
        </span>
      );

    case 'dot-matrix':
      return (
        <span className="tl-matrix-grid" style={{ width: px, height: px }} aria-hidden="true">
          {Array.from({ length: 9 }, (_, idx) => (
            <span key={idx} className={`tl-matrix-cell tl-matrix-${idx + 1}`} />
          ))}
        </span>
      );

    case 'dna-helix':
      return (
        <span className="tl-helix-row" style={{ width: px * 1.15, height: px }} aria-hidden="true">
          {[0, 1, 2, 3].map((idx) => (
            <span key={idx} className="tl-helix-col" style={{ '--idx': idx }}>
              <span className="tl-helix-dot tl-helix-a" />
              <span className="tl-helix-dot tl-helix-b" />
            </span>
          ))}
        </span>
      );

    case 'elastic-chase':
      return (
        <svg className="tl-svg" width={px} height={px} viewBox="0 0 48 48" aria-hidden="true">
          <g className="tl-chase-dot tl-chase-1"><circle className="tl-fill" cx="24" cy="7" r="3.3" /></g>
          <g className="tl-chase-dot tl-chase-2"><circle className="tl-fill" cx="24" cy="7" r="3.3" opacity="0.78" /></g>
          <g className="tl-chase-dot tl-chase-3"><circle className="tl-fill" cx="24" cy="7" r="3.3" opacity="0.56" /></g>
          <g className="tl-chase-dot tl-chase-4"><circle className="tl-fill" cx="24" cy="7" r="3.3" opacity="0.34" /></g>
        </svg>
      );

    case 'segmented-wheel':
      return (
        <svg className="tl-svg" width={px} height={px} viewBox="0 0 48 48" aria-hidden="true">
          {Array.from({ length: 12 }, (_, idx) => (
            <line
              key={idx}
              className="tl-wheel-spoke"
              x1="24"
              y1="5.5"
              x2="24"
              y2="12"
              strokeWidth="2.8"
              strokeLinecap="round"
              transform={`rotate(${idx * 30} 24 24)`}
              style={{ '--spoke': idx }}
            />
          ))}
        </svg>
      );

    case 'linear-shuttle':
      return (
        <span
          className="tl-linear-track"
          style={{ width: Math.max(40, Math.round(px * 1.45)), height: Math.max(4, Math.round(px * 0.14)) }}
          aria-hidden="true"
        >
          <span className="tl-linear-capsule" />
        </span>
      );

    case 'diamond-rotate':
      return (
        <svg className="tl-svg" width={px} height={px} viewBox="0 0 48 48" aria-hidden="true">
          <rect
            className="tl-diamond-outer"
            x="11"
            y="11"
            width="26"
            height="26"
            rx="5"
            fill="none"
            strokeWidth="2.8"
          />
          <rect
            className="tl-diamond-inner"
            x="17.5"
            y="17.5"
            width="13"
            height="13"
            rx="3"
            fill="none"
            strokeWidth="2.6"
          />
        </svg>
      );

    case 'ripple-core':
    default:
      return (
        <svg className="tl-svg" width={px} height={px} viewBox="0 0 48 48" aria-hidden="true">
          <circle className="tl-ripple tl-ripple-1" cx="24" cy="24" r="18" fill="none" strokeWidth="2.4" />
          <circle className="tl-ripple tl-ripple-2" cx="24" cy="24" r="18" fill="none" strokeWidth="2.4" />
          <circle className="tl-fill tl-core-beat" cx="24" cy="24" r="5" />
        </svg>
      );
  }
}

export default function TimelessLoader({
  variant = 'swiss-arc',
  size = 'md',
  tone = 'brand',
  speed = 'normal',
  paused = false,
  label = '',
  fullPage = false,
  section = false,
  inline = false,
  delayMs = 0,
  className = '',
}) {
  // Default anti-flash delay for block loaders so fast navigations don't
  // flash a loader and then immediately replace it with content.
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

  const config = getTimelessVariant(variant);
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
      {renderLoaderVisual(config.id, px)}
      {label ? (
        <span className="timeless-loader-label">{label}</span>
      ) : (
        <span className="timeless-loader-sr-only">Loading</span>
      )}
    </span>
  );
}
