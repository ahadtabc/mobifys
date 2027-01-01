// 500 Internal Server Error Page: Mobifys Squircle Pod (Dizzy X-Eyes + Sparking Antenna)

import { useEffect, useId } from 'react';
import { Link } from 'react-router-dom';
import '@/styles/pages/shared/NotFoundPage.css';

function DizzyMobifysPod() {
  const uid = useId().replace(/:/g, '');

  return (
    <div className="mf-art mf-v5-sleep" aria-hidden="true">
      <svg
        viewBox="-12 -8 72 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="mf-svg"
      >
        <defs>
          <linearGradient
            id={`${uid}-body`}
            x1="10"
            y1="13"
            x2="38"
            y2="41"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#ff5722" />
            <stop offset="100%" stopColor="#ea580c" />
          </linearGradient>
        </defs>

        <text className="mf-z1" x="39" y="10" fill="#ff5722" fontSize="6.5" fontWeight="900">
          !
        </text>
        <text className="mf-z2" x="45" y="4" fill="#fb923c" fontSize="5.2" fontWeight="900">
          !
        </text>
        <text className="mf-z3" x="49" y="-1" fill="#fdba74" fontSize="4.2" fontWeight="900">
          !
        </text>

        <g className="mf-breathe">
          <rect x="21" y="5.5" width="6" height="4.2" rx="2.1" fill="#ff5722" />
          <rect
            className="mf-ear-l"
            x="6"
            y="21.5"
            width="5.5"
            height="11"
            rx="2.75"
            fill="#ff5722"
          />
          <rect
            className="mf-ear-r"
            x="36.5"
            y="21.5"
            width="5.5"
            height="11"
            rx="2.75"
            fill="#ff5722"
          />
          <rect x="9.5" y="13.5" width="29" height="27" rx="12" fill={`url(#${uid}-body)`} />
          <rect x="14" y="21" width="20" height="12" rx="6" fill="#ffffff" />
          {/* Dizzy X Eyes */}
          <path
            d="M17.5 25 L21 28.5 M21 25 L17.5 28.5"
            stroke="#ff5722"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M27 25 L30.5 28.5 M30.5 25 L27 28.5"
            stroke="#ff5722"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}

export default function ServerErrorPage({
  onRetry,
  homePath = '/',
  useAnchorLinks = false,
}) {
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
      return;
    }
    window.location.reload();
  };

  return (
    <section className="not-found-page" aria-labelledby="server-error-heading">
      <div className="not-found-content" role="status">
        <DizzyMobifysPod />

        <span className="not-found-pill">ERROR 500</span>

        <h1 id="server-error-heading">Internal server error</h1>

        <p className="not-found-subtitle">
          Something went wrong on our end while processing your request. Please try again in a
          moment.
        </p>

        <div className="not-found-actions">
          <button type="button" onClick={handleRetry} className="not-found-btn-primary">
            <span>Try Again</span>
          </button>

          {useAnchorLinks ? (
            <a href={homePath} className="not-found-btn-secondary">
              <span>Back to Home</span>
            </a>
          ) : (
            <Link to={homePath} className="not-found-btn-secondary">
              <span>Back to Home</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
