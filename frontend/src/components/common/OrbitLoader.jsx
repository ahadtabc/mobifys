// React Component: OrbitLoader — Reusable animated loading spinner with layout presets...

import { useEffect, useState } from 'react';
import './OrbitLoader.css';

// --- Component State & Hooks ---
export default function OrbitLoader({
  size = 'md',
  label = '',
  fullPage = false,
  section = false,
  inline = false,
  tone = 'brand',
  delayMs = 0,
  className = '',
}) {
  const [visible, setVisible] = useState(delayMs <= 0);

  // --- Load Data / Side Effects (useEffect) ---
  useEffect(() => {
    if (delayMs <= 0) {
      return undefined;
    }

    const timer = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);

  // --- Derived Styles & Early Return ---
  const rootClass = [
    'orbit-loader-wrap',
    fullPage ? 'is-full-page' : '',
    section ? 'is-section' : '',
    inline ? 'is-inline' : '',
    `tone-${tone}`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (!visible) {
    return fullPage || section ? (
      <span className={rootClass} aria-hidden="true" />
    ) : null;
  }

  // --- UI Render (JSX) ---
  return (
    <span className={rootClass} role="status" aria-live="polite">
      {/* Animated circular ring */}
      <span className={`orbit-loader-ring size-${size}`} aria-hidden="true">
        <span className="orbit-loader-track" />
        <span className="orbit-loader-arc" />
      </span>
      {label ? (
        <span className="orbit-loader-label">{label}</span>
      ) : (
        <span className="orbit-loader-sr-only">Loading</span>
      )}
    </span>
  );
}
