import { useEffect, useState } from 'react';
import './OrbitLoader.css';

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

  useEffect(() => {
    if (delayMs <= 0) {
      return undefined;
    }

    const timer = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);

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

  return (
    <span className={rootClass} role="status" aria-live="polite">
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
