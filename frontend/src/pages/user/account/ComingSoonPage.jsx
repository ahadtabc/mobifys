// Coming Soon Page: placeholder for upcoming account sections

import { Link } from 'react-router-dom';
import { Package, Heart, ArrowRight } from 'lucide-react';
import './accountShared.css';

export default function UserComingSoon({ title }) {
  // --- State ---
  const isWishlist = title.toLowerCase().includes('wishlist');
  const Icon = isWishlist ? Heart : Package;

  // --- Render ---
  return (
    <div className="account-page">
      {/* Header */}
      <div className="account-page-header">
        <div>
          <h1>{title}</h1>
          <p>
            {isWishlist
              ? 'Save robotics products you want to compare or purchase later.'
              : 'Track your hardware orders, shipping updates, and invoices.'}
          </p>
        </div>
      </div>

      {/* Placeholder Card */}
      <div className="account-coming-soon-card">
        <div className="account-coming-soon-icon">
          <Icon size={22} />
        </div>
        <h2>{title} module coming soon</h2>
        <p>
          We are finishing this section. In the meantime, browse our robotics catalog.
        </p>
        <Link to="/products" className="btn-account-primary">
          Browse Products <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
