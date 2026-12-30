// Product Details Tabs: Customer Reviews section (score summary, rate CTA, review list)

import { useState } from 'react';
import { Star } from 'lucide-react';
import ReviewPhotoModal from '@/components/common/ReviewPhotoModal';
import RateProductModal from '@/components/user/catalog/RateProductModal';

export default function ProductDetailsTabs({
  product,
  avgRatingDisplay,
  canReview = false,
  hasReviewed = false,
  onReviewPublished,
}) {
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [rateModalOpen, setRateModalOpen] = useState(false);
  return (
    <section id="pdp-details-tabs" className="pdp-tabs-section">
      <div className="pdp-tabs-bar">
        <span className="pdp-tab-btn active">
          Customer Reviews ({product.reviews?.length || 0})
        </span>
      </div>

      <div className="pdp-reviews-grid">
        <div className="pdp-review-summary-card">
          <div className="pdp-score-label">CUSTOMER SCORE</div>
          <div className="pdp-score-value">
            {avgRatingDisplay}
            <span>/ 5.0</span>
          </div>

          {hasReviewed ? (
            <div className="pdp-review-done-note">
              You have already reviewed this product. Thank you for your feedback!
            </div>
          ) : canReview ? (
            <button
              type="button"
              onClick={() => setRateModalOpen(true)}
              className="pdp-submit-review-btn"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                marginTop: 18,
              }}
            >
              <Star size={16} fill="currentColor" strokeWidth={0} /> Rate this product
            </button>
          ) : (
            <p className="pdp-review-locked-note">
              Reviews are available once this product has been delivered to you.
            </p>
          )}
        </div>

        <div className="pdp-reviews-list">
          {(product.reviews || []).length === 0 ? (
            <div className="pdp-review-item-card empty">
              <p>No customer reviews yet. Be the first to review {product.name}!</p>
            </div>
          ) : (
            product.reviews.map((rev, idx) => (
              <div key={rev._id || idx} className="pdp-review-item-card">
                <div className="pdp-review-item-head">
                  <div className="pdp-reviewer-meta">
                    <span className="pdp-reviewer-avatar">
                      {rev.isDeletedUser || rev.userName === 'Deleted User'
                        ? 'D'
                        : (rev.userName || 'M').charAt(0).toUpperCase()}
                    </span>
                    <strong
                      style={
                        rev.isDeletedUser || rev.userName === 'Deleted User'
                          ? { color: '#6b7280', fontStyle: 'italic' }
                          : undefined
                      }
                    >
                      {rev.isDeletedUser ? 'Deleted User' : rev.userName}
                    </strong>
                    {rev.isEdited && (
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          color: '#6b7280',
                          background: '#f3f4f6',
                          padding: '2px 7px',
                          borderRadius: '999px',
                        }}
                      >
                        Edited
                      </span>
                    )}
                  </div>
                  <span className="pdp-review-stars">
                    {'★'.repeat(rev.rating)}
                  </span>
                </div>
                {rev.comment && <p className="pdp-review-comment">{rev.comment}</p>}
                {rev.images?.length > 0 && (
                  <div className="pdp-review-photos">
                    {rev.images.map((src, imgIdx) => (
                      <button
                        key={src}
                        type="button"
                        className="pdp-review-photo-btn"
                        aria-label={`Preview review photo ${imgIdx + 1}`}
                        onClick={() =>
                          setPreviewPhoto({
                            images: rev.images,
                            initialIndex: imgIdx,
                            reviewerName: rev.userName || 'Customer',
                            rating: rev.rating,
                            date: rev.createdAt,
                            productName: product.name,
                            caption: rev.comment || product.name,
                          })
                        }
                      >
                        <img src={src} alt="Review photo" loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <ReviewPhotoModal
        isOpen={Boolean(previewPhoto)}
        images={previewPhoto?.images || []}
        initialIndex={previewPhoto?.initialIndex || 0}
        productName={previewPhoto?.productName || ''}
        reviewerName={previewPhoto?.reviewerName || ''}
        rating={previewPhoto?.rating || 0}
        date={previewPhoto?.date || ''}
        caption={previewPhoto?.caption || ''}
        onClose={() => setPreviewPhoto(null)}
      />

      <RateProductModal
        productId={rateModalOpen ? product._id : ''}
        initialProduct={rateModalOpen ? product : null}
        initialReviewAccess={{ canReview, hasReviewed }}
        onClose={() => setRateModalOpen(false)}
        onPublished={onReviewPublished}
      />
    </section>
  );
}
