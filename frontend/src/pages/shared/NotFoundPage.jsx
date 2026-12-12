// 404 Not Found Page: Hero Aurora Atmospheric variant matched to Mobifys storefront

import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import './NotFoundPage.css';

export default function NotFoundPage() {
  return (
    <section className="not-found-page" aria-labelledby="not-found-heading">
      <div className="not-found-glow not-found-glow--tr" aria-hidden="true" />
      <div className="not-found-glow not-found-glow--bl" aria-hidden="true" />

      <div className="not-found-content" role="status">
        <div className="not-found-watermark" aria-hidden="true">
          404
        </div>
        <h1 id="not-found-heading">
          Page <span className="not-found-title-accent">Not Found.</span>
        </h1>
        <p className="not-found-subtitle">
          The page you are looking for doesn&apos;t exist. Return to the
          homepage to continue exploring Mobifys.
        </p>
        <div className="not-found-actions">
          <Link to="/" className="not-found-btn-primary">
            <Home size={15} />
            Return to Home
          </Link>
        </div>
      </div>
    </section>
  );
}
