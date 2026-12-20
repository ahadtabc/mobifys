// 404 Not Found Page: Mobifys Empty Parcel variant

import { Link } from 'react-router-dom';
import { Home, Package } from 'lucide-react';
import './NotFoundPage.css';

function EmptyParcelIllustration() {
  return (
    <svg
      className="not-found-parcel-svg"
      viewBox="0 0 210 135"
      fill="none"
      aria-hidden="true"
    >
      <ellipse cx="105" cy="122" rx="52" ry="6" fill="#f1dfd4" />
      <polygon
        points="60,54 105,36 150,54 105,72"
        fill="#fff3ed"
        stroke="#ff5722"
        strokeWidth="2"
      />
      <polygon
        points="60,54 105,72 105,114 60,96"
        fill="#ffe4d6"
        stroke="#ff5722"
        strokeWidth="2"
      />
      <polygon
        points="105,72 150,54 150,96 105,114"
        fill="#ffd5c2"
        stroke="#ff5722"
        strokeWidth="2"
      />
      <polygon
        points="60,54 44,38 89,22 105,36"
        fill="#ffffff"
        stroke="#ff5722"
        strokeWidth="2"
      />
      <polygon
        points="150,54 166,38 121,22 105,36"
        fill="#ffffff"
        stroke="#ff5722"
        strokeWidth="2"
      />
      <text x="98" y="24" fill="#ff5722" fontSize="22" fontWeight="900">
        ?
      </text>
      <circle cx="72" cy="24" r="3" fill="#fb923c" />
      <circle cx="140" cy="26" r="2.5" fill="#fb923c" />
    </svg>
  );
}

export default function NotFoundPage() {
  return (
    <section className="not-found-page" aria-labelledby="not-found-heading">
      <div className="not-found-content" role="status">
        <EmptyParcelIllustration />

        <span className="not-found-pill">
          <Package size={12} aria-hidden="true" />
          <span>OOPS! EMPTY PARCEL • 404</span>
        </span>

        <h1 id="not-found-heading">Nothing inside this box!</h1>

        <p className="not-found-subtitle">
         Page not found. Return home to explore Mobifys.
        </p>

        <div className="not-found-actions">
          <Link to="/" className="not-found-btn-primary">
            <Home size={15} />
            <span>Home</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
