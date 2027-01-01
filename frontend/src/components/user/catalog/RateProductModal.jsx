// RateProductModal: unified white-card rating modal (and standalone body) with inline photo upload and footer

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  ChevronRight,
  Cpu,
  ImagePlus,
  Layers,
  Lock,
  Star,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import ReviewPhotoModal from '@/components/common/ReviewPhotoModal';
import TimelessLoader from '@/components/common/TimelessLoader';
import { invalidateApiCache, swrGet } from '@/utils/apiCache';
import { getSentimentMeta } from '@/pages/user/catalog/components/rateVariants';
import '@/styles/components/user/catalog/RateProductModal.css';

const MAX_NEW_PHOTOS = 4;

function findUserReview(product, user) {
  if (!product || !user) return null;
  return (product.reviews || []).find(
    (rev) => String(rev.userId) === String(user._id)
  ) || null;
}

function getInitialVariant(product) {
  return (
    (product?.variants || []).find((v) => v.isFeatured) ||
    (product?.variants || [])[0] ||
    null
  );
}

function RateProductModalBody({
  resolvedProductId,
  initialProduct = null,
  initialReviewAccess = null,
  onClose,
  onPublished,
  isStandalone = false,
}) {
  const { user } = useSelector((state) => state.auth);
  const hasMatchingInitial = Boolean(
    initialProduct && String(initialProduct._id) === String(resolvedProductId)
  );
  const seededProduct = hasMatchingInitial ? initialProduct : null;
  const seededReview = findUserReview(seededProduct, user);
  const seededVariant = getInitialVariant(seededProduct);

  const [product, setProduct] = useState(seededProduct);
  const [reviewAccess, setReviewAccess] = useState(
    initialReviewAccess || { canReview: false, hasReviewed: false }
  );
  const [loading, setLoading] = useState(!hasMatchingInitial);
  const [loadError, setLoadError] = useState('');

  const [rating, setRating] = useState(seededReview?.rating || 0);
  const [hoverRating, setHoverRating] = useState(0);
  const [isWaveActive, setIsWaveActive] = useState(false);
  const waveTimerRef = useRef(null);
  const [comment, setComment] = useState(seededReview?.comment || '');
  const [keptImages, setKeptImages] = useState(seededReview?.images || []);
  const [newFiles, setNewFiles] = useState([]);
  const [publishing, setPublishing] = useState(false);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState('');
  const fileInputRef = useRef(null);
  const hasUserEditedRef = useRef(false);

  const [selectedColor] = useState(seededVariant?.color || '');
  const [selectedTier] = useState(seededVariant?.tier || 'Standard');

  const needsFullHydration =
    !hasMatchingInitial || !Array.isArray(initialProduct?.reviews);

  useEffect(() => {
    if (!needsFullHydration) return undefined;

    let active = true;
    swrGet(
      `/products/${resolvedProductId}`,
      {},
      {
        ttlMs: 30000,
        onRevalidate: (freshData) => {
          if (!active || !freshData?.product) return;
          const p = freshData.product;
          setProduct(p);
          setReviewAccess(
            freshData.reviewAccess || { canReview: true, hasReviewed: false }
          );
          if (!hasUserEditedRef.current) {
            const existing = findUserReview(p, user);
            if (existing) {
              setRating(existing.rating || 0);
              setComment(existing.comment || '');
              setKeptImages(existing.images || []);
            }
          }
        },
      }
    )
      .then(({ data }) => {
        if (!active || !data?.product) return;
        const p = data.product;
        setProduct(p);
        setReviewAccess(data.reviewAccess || { canReview: true, hasReviewed: false });

        if (!hasUserEditedRef.current) {
          const existing = findUserReview(p, user);
          if (existing) {
            setRating(existing.rating || 0);
            setComment(existing.comment || '');
            setKeptImages(existing.images || []);
          }
        }
      })
      .catch((err) => {
        if (active && !hasMatchingInitial) {
          setLoadError(
            err.response?.data?.message || 'Could not load this product. Please try again.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [needsFullHydration, hasMatchingInitial, resolvedProductId, user]);

  useEffect(() => {
    if (isStandalone) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !publishing && !previewPhotoUrl) {
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isStandalone, publishing, previewPhotoUrl, onClose]);

  useEffect(
    () => () => {
      if (waveTimerRef.current) clearTimeout(waveTimerRef.current);
      newFiles.forEach((entry) => URL.revokeObjectURL(entry.previewUrl));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const variants = useMemo(() => product?.variants || [], [product]);
  const colorGroups = useMemo(
    () => (Array.isArray(product?.colorImages) ? product.colorImages : []),
    [product]
  );

  const activeVariant = useMemo(() => {
    const colorVal = selectedColor || seededVariant?.color || '';
    const tierVal = selectedTier || seededVariant?.tier || 'Standard';
    return (
      variants.find(
        (v) =>
          String(v.color || '') === String(colorVal) &&
          String(v.tier || 'Standard') === String(tierVal)
      ) ||
      variants.find((v) => v.isFeatured) ||
      variants[0] ||
      null
    );
  }, [variants, selectedColor, selectedTier, seededVariant]);

  const galleryImages = useMemo(() => {
    const activeColor = activeVariant?.color || selectedColor;
    const group = colorGroups.find((g) => String(g.color) === String(activeColor));
    if (group?.images?.length) return group.images;
    return product?.images || [];
  }, [colorGroups, activeVariant?.color, selectedColor, product]);

  const handleSelectStar = (star) => {
    hasUserEditedRef.current = true;
    setRating(star);
    setHoverRating(0);
    setIsWaveActive(false);
    if (waveTimerRef.current) clearTimeout(waveTimerRef.current);
    requestAnimationFrame(() => {
      setIsWaveActive(true);
      waveTimerRef.current = setTimeout(() => setIsWaveActive(false), 700);
    });
  };

  const handleAddPhotos = (event) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    if (!selected.length) return;
    const room = MAX_NEW_PHOTOS - (keptImages.length + newFiles.length);
    if (room <= 0) {
      toast.error(`You can add up to ${MAX_NEW_PHOTOS} photos`);
      return;
    }
    const accepted = selected
      .filter((file) => file.type.startsWith('image/'))
      .slice(0, room)
      .map((file) => ({ file, previewUrl: URL.createObjectURL(file) }));
    if (!accepted.length) {
      toast.error('Please select image files');
      return;
    }
    setNewFiles((prev) => [...prev, ...accepted]);
  };

  const handleRemoveNewPhoto = (previewUrl) => {
    setNewFiles((prev) => {
      const target = prev.find((entry) => entry.previewUrl === previewUrl);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((entry) => entry.previewUrl !== previewUrl);
    });
  };

  const handlePublish = async (event) => {
    event.preventDefault();
    if (!rating || rating < 1) {
      toast.error('Please select a star rating');
      return;
    }
    try {
      setPublishing(true);
      const formData = new FormData();
      formData.append('rating', String(rating));
      formData.append('comment', comment.trim());
      formData.append('keepImages', JSON.stringify(keptImages));
      newFiles.forEach((entry) => formData.append('images', entry.file));

      await axiosInstance.post(`/products/${product._id}/reviews`, formData);
      invalidateApiCache('/products');
      toast.success(reviewAccess.hasReviewed ? 'Review updated!' : 'Review published!');
      await Promise.resolve(onPublished?.()).catch(() => {});
      onClose?.();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not publish your review');
    } finally {
      setPublishing(false);
    }
  };

  const displayRating = hoverRating || rating;
  const sentiment = getSentimentMeta(displayRating);
  const canInteract = reviewAccess.canReview || reviewAccess.hasReviewed;
  const displaySku = activeVariant?.sku || product?.sku;
  const displayColor = activeVariant?.color || selectedColor;
  const mainImage = galleryImages[0];
  const totalPhotoCount = keptImages.length + newFiles.length;

  const cardBody = loading ? (
    <div className="rate-modal-card">
      {!isStandalone && (
        <button
          type="button"
          className="rate-modal-close"
          onClick={onClose}
          aria-label="Close rating modal"
        >
          <X size={18} />
        </button>
      )}
      <TimelessLoader section label="Loading product..." />
    </div>
  ) : !product ? (
    <div className="rate-modal-card rate-modal-card--centered">
      {!isStandalone && (
        <button
          type="button"
          className="rate-modal-close"
          onClick={onClose}
          aria-label="Close rating modal"
        >
          <X size={18} />
        </button>
      )}
      <h2 className="rate-locked-title">Product unavailable</h2>
      <p className="rate-locked-text">{loadError || 'This product could not be found.'}</p>
    </div>
  ) : (
    <div className="rate-modal-card">
      <div className="rate-product-header">
        <div className="rate-product-main">
          <div className="rate-thumb-box">
            {mainImage ? (
              <img src={mainImage} alt={product.name} className="rate-thumb-img" />
            ) : (
              <div className="rate-thumb-empty">
                <Cpu size={24} />
              </div>
            )}
          </div>
          <div className="rate-product-copy">
            {product.brand && <span className="rate-brand-pill">{product.brand}</span>}
            <h2 id="rate-modal-title" className="rate-product-title">
              {product.name}
            </h2>
            <div className="rate-product-meta">
              {displaySku && (
                <span className="rate-meta-chip">
                  <Layers size={12} /> <strong>{displaySku}</strong>
                </span>
              )}
              {displayColor && <span className="rate-meta-chip">{displayColor}</span>}
            </div>
          </div>
        </div>

        {!isStandalone && (
          <button
            type="button"
            className="rate-modal-close"
            onClick={onClose}
            disabled={publishing}
            aria-label="Close rating modal"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <div className="rate-divider" />

      {!canInteract ? (
        <div className="rate-locked-block">
          <div className="rate-locked-icon">
            <Lock size={20} />
          </div>
          <h3 className="rate-locked-title">Order Delivery Required</h3>
          <p className="rate-locked-text">
            Reviews unlock once this unit has been delivered to your account. Open your delivered
            orders to submit feedback.
          </p>
          <Link to="/profile/orders" onClick={onClose} className="rate-locked-cta">
            Go to My Orders <ChevronRight size={15} />
          </Link>
        </div>
      ) : (
        <form onSubmit={handlePublish}>
          <div className="rate-score-header">
            <div>
              <span className="rate-section-kicker">
                {reviewAccess.hasReviewed ? 'UPDATE RATING' : 'RATE THIS HARDWARE'}
              </span>
              <div className="rate-score-title-row">
                <h3>Your Score</h3>
                <span
                  className="rate-sentiment-pill"
                  style={{ color: sentiment.color, backgroundColor: sentiment.bg }}
                >
                  {sentiment.label}
                </span>
              </div>
            </div>
            <div className="rate-score-fraction">
              <strong>{displayRating || 0}.0</strong>
              <span>/ 5</span>
            </div>
          </div>

          <div className="rate-stars-bar" onMouseLeave={() => setHoverRating(0)}>
            {[1, 2, 3, 4, 5].map((star) => {
              const isActiveStar = displayRating >= star;
              const isWaving = isWaveActive && star <= rating;
              return (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHoverRating(star)}
                  onClick={() => handleSelectStar(star)}
                  aria-label={`Rate ${star} out of 5 stars`}
                  aria-pressed={rating === star}
                  style={{ animationDelay: `${(star - 1) * 45}ms` }}
                  className={`rate-star-btn ${isActiveStar ? 'active' : ''} ${
                    isWaving ? 'is-waving' : ''
                  }`}
                >
                  <Star size={30} fill="currentColor" strokeWidth={0} />
                </button>
              );
            })}
          </div>

          <div className="rate-field-group">
            <div className="rate-field-top">
              <label htmlFor="rate-comment" className="rate-field-label">
                Review Notes
              </label>
              <span className="rate-char-count">{comment.length} chars</span>
            </div>
            <textarea
              id="rate-comment"
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share build quality, motion precision, battery life, or setup notes..."
              className="rate-textarea"
            />
          </div>

          {/* Add Photo Section Directly Below Review Notes */}
          <div className="rate-photos-section">
            <div className="rate-photos-head">
              <div>
                <span className="rate-field-label">Add Photo</span>
                <span className="rate-photos-sub">
                  {totalPhotoCount}/{MAX_NEW_PHOTOS} optional
                </span>
              </div>
              {totalPhotoCount < MAX_NEW_PHOTOS && (
                <button
                  type="button"
                  className="rate-add-photos-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus size={14} />
                  <span>Add Photos</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={handleAddPhotos}
              />
            </div>

            {(keptImages.length > 0 || newFiles.length > 0) && (
              <div className="rate-photo-grid">
                {keptImages.map((src) => (
                  <span key={src} className="rate-photo-thumb">
                    <img
                      src={src}
                      alt="Uploaded review"
                      onClick={() => setPreviewPhotoUrl(src)}
                      title="Click to preview photo"
                    />
                    <button
                      type="button"
                      aria-label="Remove photo"
                      onClick={() => setKeptImages((prev) => prev.filter((u) => u !== src))}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
                {newFiles.map((entry) => (
                  <span key={entry.previewUrl} className="rate-photo-thumb">
                    <img
                      src={entry.previewUrl}
                      alt="Review upload"
                      onClick={() => setPreviewPhotoUrl(entry.previewUrl)}
                      title="Click to preview photo"
                    />
                    <button
                      type="button"
                      aria-label="Remove photo"
                      onClick={() => handleRemoveNewPhoto(entry.previewUrl)}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* White Main Box Footer: Rate Count Left, Submit Button Right */}
          <div className="rate-card-footer">
            <div className="rate-footer-count">
              <strong>{displayRating || 0}.0 / 5.0</strong>
              <span>{sentiment.label}</span>
            </div>

            <button type="submit" disabled={publishing} className="rate-publish-btn">
              {publishing ? (
                <TimelessLoader inline size="xs" tone="light" label="Publishing..." />
              ) : reviewAccess.hasReviewed ? (
                'Update Review'
              ) : (
                'Publish Review'
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );

  return (
    <>
      {isStandalone ? (
        cardBody
      ) : (
        <div
          className="rate-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget && !publishing) {
              onClose?.();
            }
          }}
        >
          <div
            className="rate-modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rate-modal-title"
          >
            {cardBody}
          </div>
        </div>
      )}

      <ReviewPhotoModal
        isOpen={Boolean(previewPhotoUrl)}
        images={[...keptImages, ...newFiles.map((entry) => entry.previewUrl)]}
        initialIndex={Math.max(
          0,
          [...keptImages, ...newFiles.map((entry) => entry.previewUrl)].indexOf(
            previewPhotoUrl
          )
        )}
        productName={product?.name || ''}
        reviewerName={user?.name || 'Your Review'}
        rating={displayRating || 0}
        onClose={() => setPreviewPhotoUrl('')}
      />
    </>
  );
}

export default function RateProductModal({
  productId = '',
  initialProduct = null,
  initialReviewAccess = null,
  onClose,
  onPublished,
  isStandalone = false,
}) {
  const resolvedProductId = productId || initialProduct?._id || '';
  if (!resolvedProductId) return null;

  return (
    <RateProductModalBody
      key={String(resolvedProductId)}
      resolvedProductId={String(resolvedProductId)}
      initialProduct={initialProduct}
      initialReviewAccess={initialReviewAccess}
      onClose={onClose}
      onPublished={onPublished}
      isStandalone={isStandalone}
    />
  );
}
