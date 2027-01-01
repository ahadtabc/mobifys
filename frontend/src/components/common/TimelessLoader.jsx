// TimelessLoader: bespoke liquid-arc SVG loader with adaptive throttling & responsive sizing

import { useEffect, useId, useState } from 'react';
import '@/styles/components/common/TimelessLoader.css';

const SIZE_MAP = {
  xs: 18,
  sm: 26,
  md: 44,
  lg: 60,
  xl: 84,
};

const SLOW_CONNECTION_TYPES = new Set(['slow-2g', '2g', '3g']);

const readNetworkProfile = () => {
  if (typeof navigator === 'undefined') {
    return { tier: 'fast', saveData: false };
  }
  if (navigator.onLine === false) {
    return { tier: 'offline', saveData: false };
  }
  const conn =
    navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) {
    return { tier: 'fast', saveData: false };
  }
  const saveData = Boolean(conn.saveData);
  const effectiveType = String(conn.effectiveType || '').toLowerCase();
  const rtt = Number(conn.rtt || 0);
  const downlink = Number(conn.downlink || 0);

  const isSlow =
    saveData ||
    SLOW_CONNECTION_TYPES.has(effectiveType) ||
    rtt >= 400 ||
    (downlink > 0 && downlink < 1.2);

  return {
    tier: isSlow ? 'slow' : 'fast',
    saveData,
  };
};

function useAdaptiveLoaderState({ fullPage, section, inline }) {
  const [network, setNetwork] = useState(readNetworkProfile);
  const [elapsedStage, setElapsedStage] = useState(0); // 0: normal, 1: slow (>4s), 2: very slow (>10s)

  useEffect(() => {
    const syncNetwork = () => setNetwork(readNetworkProfile());
    window.addEventListener('online', syncNetwork);
    window.addEventListener('offline', syncNetwork);

    const conn =
      typeof navigator !== 'undefined'
        ? navigator.connection || navigator.mozConnection || navigator.webkitConnection
        : null;
    conn?.addEventListener?.('change', syncNetwork);

    return () => {
      window.removeEventListener('online', syncNetwork);
      window.removeEventListener('offline', syncNetwork);
      conn?.removeEventListener?.('change', syncNetwork);
    };
  }, []);

  useEffect(() => {
    if (inline || (!fullPage && !section)) return undefined;
    const t1 = setTimeout(() => setElapsedStage(1), 4000);
    const t2 = setTimeout(() => setElapsedStage(2), 10000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [inline, fullPage, section]);

  return { ...network, elapsedStage };
}

function LiquidArcSvg({ px, uid, isLite = false }) {
  const gradId = `tl-liquid-grad-${uid}`;
  const glowId = `tl-liquid-glow-${uid}`;

  return (
    <svg
      className="tl-svg tl-liquid-svg"
      width={px}
      height={px}
      style={{ '--tl-px': `${px}px` }}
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

        {!isLite && (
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
        )}
      </defs>

      <g
        className="tl-liquid-group"
        filter={isLite ? undefined : `url(#${glowId})`}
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
  speed = 'auto',
  paused = false,
  label = '',
  fullPage = false,
  section = false,
  inline = false,
  delayMs = 0,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const { tier, saveData, elapsedStage } = useAdaptiveLoaderState({
    fullPage,
    section,
    inline,
  });

  // Show immediately on slow/offline connections; brief delay on fast connections to avoid flicker.
  const defaultDelay = fullPage || section ? (tier === 'fast' ? 350 : 0) : 0;
  const resolvedDelayMs = delayMs > 0 ? delayMs : defaultDelay;
  const [visible, setVisible] = useState(resolvedDelayMs <= 0);
  const isVisible = resolvedDelayMs <= 0 || visible;

  useEffect(() => {
    if (resolvedDelayMs <= 0) return undefined;
    const timer = setTimeout(() => setVisible(true), resolvedDelayMs);
    return () => clearTimeout(timer);
  }, [resolvedDelayMs]);

  if (!isVisible) {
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
  const effectiveSpeed =
    speed === 'auto' ? (tier === 'fast' ? 'fast' : 'slow') : speed;
  const isLite = saveData || tier === 'slow' || tier === 'offline';

  const wrapClass = [
    'timeless-loader',
    `tone-${tone}`,
    `speed-${effectiveSpeed}`,
    `net-${tier}`,
    isLite ? 'is-lite' : '',
    paused ? 'is-paused' : '',
    fullPage ? 'is-full-page' : '',
    section ? 'is-section' : '',
    inline ? 'is-inline' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  let adaptiveHint = '';
  if (!inline && (fullPage || section)) {
    if (tier === 'offline') {
      adaptiveHint = 'You appear to be offline. Waiting for connection...';
    } else if (elapsedStage >= 2) {
      adaptiveHint =
        tier === 'slow'
          ? 'Slow connection detected â€” still working on it...'
          : 'Taking longer than usual, please wait...';
    } else if (elapsedStage === 1 && tier === 'slow') {
      adaptiveHint = 'Slow network detected â€” loading...';
    }
  }

  return (
    <span className={wrapClass} role="status" aria-live="polite">
      <LiquidArcSvg px={px} uid={uid} isLite={isLite} />
      {label ? (
        <span className="timeless-loader-label">{label}</span>
      ) : (
        <span className="timeless-loader-sr-only">Loading</span>
      )}
      {adaptiveHint && (
        <span
          className={`timeless-loader-hint ${tier === 'offline' ? 'is-offline' : ''}`}
        >
          {adaptiveHint}
        </span>
      )}
    </span>
  );
}
