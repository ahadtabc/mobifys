// React Component: OrbitLoader — App-wide loader powered by TimelessLoader (Variant 13: Chrono Sweep)

import { useEffect, useState } from 'react';
import TimelessLoader from './TimelessLoader';

const ORBIT_SIZE_PX = {
  xs: 15,
  sm: 20,
  md: 34,
  lg: 42,
  xl: 64,
};

export default function OrbitLoader({
  variant = 'radar-sweep',
  size = 'md',
  label = '',
  fullPage = false,
  section = false,
  inline = false,
  tone = 'brand',
  speed = 'normal',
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

  const resolvedSize = typeof size === 'number' ? size : ORBIT_SIZE_PX[size] || ORBIT_SIZE_PX.md;

  return (
    <TimelessLoader
      variant={variant}
      size={resolvedSize}
      tone={tone}
      speed={speed}
      label={label}
      fullPage={fullPage}
      section={section}
      inline={inline}
      className={className}
    />
  );
}
