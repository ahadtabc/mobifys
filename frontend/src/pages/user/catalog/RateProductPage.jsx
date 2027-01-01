// RateProductPage: standalone fallback route wrapping RateProductModal

import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import RateProductModal from '@/components/user/catalog/RateProductModal';
import '@/styles/pages/user/catalog/RateProductPage.css';

export default function RateProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <div className="rate-page-wrapper">
      <div className="rate-top-nav">
        <Link to={`/products/${id}`} className="rate-back-link">
          <ArrowLeft size={14} /> Back to product
        </Link>
      </div>

      <RateProductModal
        productId={id}
        isStandalone
        onClose={() => navigate(`/products/${id}`)}
        onPublished={() => navigate(`/products/${id}#pdp-details-tabs`)}
      />
    </div>
  );
}
