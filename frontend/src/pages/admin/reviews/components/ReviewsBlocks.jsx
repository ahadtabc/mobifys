// Reviews Stats & Modals: KPI stat cards, star rating renderer, review detail & delete modals

import { AlertTriangle, MessageSquareText, Star, ThumbsUp, Trash2, X } from 'lucide-react';
import { formatDate } from '@/utils/formatters';
import '@/styles/adminConfirmModal.css';

export function ReviewStars({ rating = 0 }) {
  return (
    <span className="reviews-stars-wrap" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={13}
          fill={star <= rating ? '#f59e0b' : 'none'}
          color={star <= rating ? '#f59e0b' : '#cbd5e1'}
        />
      ))}
    </span>
  );
}

export function ReviewsStatsCards({ stats }) {
  return (
    <div className="reviews-stats-grid">
      <div className="reviews-stat-card">
        <div className="reviews-stat-copy">
          <span className="reviews-stat-label">Matching Reviews</span>
          <div className="reviews-stat-value">{stats.totalReviews}</div>
        </div>
        <div className="reviews-stat-icon is-orange">
          <MessageSquareText size={19} />
        </div>
      </div>
      <div className="reviews-stat-card">
        <div className="reviews-stat-copy">
          <span className="reviews-stat-label">Average Rating</span>
          <div className="reviews-stat-value">
            {stats.averageRating ? stats.averageRating.toFixed(1) : '0.0'} ★
          </div>
        </div>
        <div className="reviews-stat-icon is-amber">
          <Star size={19} fill="#d97706" />
        </div>
      </div>
      <div className="reviews-stat-card">
        <div className="reviews-stat-copy">
          <span className="reviews-stat-label">5-Star Reviews</span>
          <div className="reviews-stat-value">{stats.fiveStarCount}</div>
        </div>
        <div className="reviews-stat-icon is-green">
          <ThumbsUp size={19} />
        </div>
      </div>
      <div className="reviews-stat-card">
        <div className="reviews-stat-copy">
          <span className="reviews-stat-label">Low Ratings (1–2 ★)</span>
          <div className="reviews-stat-value">{stats.lowRatingCount}</div>
        </div>
        <div className="reviews-stat-icon is-rose">
          <AlertTriangle size={19} />
        </div>
      </div>
    </div>
  );
}

export function ReviewDetailModal({ activeReview, onClose, onDeleteRequest, onPreviewImage }) {
  if (!activeReview) return null;

  return (
    <div
      className="block-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="block-modal-card reviews-detail-card" role="dialog" aria-modal="true">
        <div className="reviews-detail-header">
          <h2>Review Details</h2>
          <button
            type="button"
            onClick={onClose}
            className="cat-action-btn"
            aria-label="Close review details"
          >
            <X size={16} />
          </button>
        </div>

        <div className="reviews-detail-meta">
          <div>
            <strong>Product:</strong> {activeReview.product?.name}
            {activeReview.category?.name ? ` (${activeReview.category.name})` : ''}
          </div>
          <div>
            <strong>Reviewer:</strong> {activeReview.userName}
          </div>
          <div className="reviews-rating-row">
            <strong>Rating:</strong> <ReviewStars rating={activeReview.rating} /> ({activeReview.rating}/5)
          </div>
          <div>
            <strong>Submitted:</strong> {formatDate(activeReview.createdAt)}
          </div>
        </div>

        <div className="reviews-detail-comment">
          {activeReview.comment || 'No written comment provided.'}
        </div>

        {activeReview.images?.length > 0 && (
          <div className="reviews-detail-photos-wrap">
            <div className="reviews-detail-photos-label">
              Uploaded Photos ({activeReview.images.length})
            </div>
            <div className="reviews-detail-photos">
              {activeReview.images.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  className="reviews-detail-photo-btn"
                  title="Click to preview photo"
                  aria-label={`Preview review photo ${idx + 1}`}
                  onClick={() => onPreviewImage?.(src, activeReview, idx)}
                >
                  <img src={src} alt={`Review upload ${idx + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="block-modal-actions" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="block-modal-cancel" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="block-modal-confirm"
            onClick={() => onDeleteRequest(activeReview)}
          >
            Delete Review
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReviewDeleteModal({ deleteTarget, deleting, onClose, onConfirm }) {
  if (!deleteTarget) return null;

  return (
    <div
      className="block-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div className="block-modal-card" role="dialog" aria-modal="true">
        <div className="block-modal-icon">
          <Trash2 size={22} />
        </div>
        <h2>Delete this review?</h2>
        <p>
          Remove {deleteTarget.userName}&apos;s {deleteTarget.rating}-star review from{' '}
          <strong>{deleteTarget.product?.name}</strong>? The product&apos;s average rating will be
          recalculated.
        </p>
        <div className="block-modal-actions">
          <button
            type="button"
            className="block-modal-cancel"
            onClick={onClose}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="block-modal-confirm"
            onClick={onConfirm}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
