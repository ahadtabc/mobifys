// Shared Mobifys Brand Mark (Variant 04: Soft Squircle Pod)
// Crisp vector mark adapting seamlessly across light and dark brand surfaces.

import { useId } from 'react';

export default function MobifysLogo({
  surface = 'light',
  className = '',
  title = 'Mobifys logo',
}) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const isDark = surface === 'dark';

  const bodyStart = '#ff5722';
  const bodyEnd = isDark ? '#e64a19' : '#ea580c';
  const earFill = '#c2410c';
  const visorFill = '#ffffff';
  const eyeFill = '#ff5722';

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={`${uid}-body`} x1="10" y1="13" x2="38" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={bodyStart} />
          <stop offset="100%" stopColor={bodyEnd} />
        </linearGradient>
        <linearGradient id={`${uid}-trail`} x1="19" y1="27" x2="29" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={eyeFill} stopOpacity="0.45" />
          <stop offset="100%" stopColor={eyeFill} stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="21" y="5.5" width="6" height="4.2" rx="2.1" fill={bodyStart} />
      <rect x="6" y="21.5" width="5.5" height="11" rx="2.75" fill={earFill} />
      <rect x="36.5" y="21.5" width="5.5" height="11" rx="2.75" fill={earFill} />
      <rect x="9.5" y="13.5" width="29" height="27" rx="12" fill={`url(#${uid}-body)`} />
      <rect x="14" y="21" width="20" height="12" rx="6" fill={visorFill} />
      <rect x="19" y="24" width="10" height="6" rx="3" fill={`url(#${uid}-trail)`} />
      <circle cx="19.3" cy="27" r="2.9" fill={eyeFill} />
      <circle cx="28.7" cy="27" r="2.9" fill={eyeFill} />
    </svg>
  );
}
