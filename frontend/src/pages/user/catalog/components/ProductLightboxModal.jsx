// Product Lightbox Modal: fullscreen product image gallery viewer

import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export default function ProductLightboxModal({
  isOpen,
  productName,
  productImages,
  safeActiveImageIdx,
  activeImageUrl,
  onClose,
  onStepImage,
  onSelectImage,
}) {
  if (!isOpen || !activeImageUrl) return null;

  return (
    <div
      className="pdp-lightbox-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="pdp-lightbox-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`${productName} image gallery`}
      >
        <div className="pdp-lightbox-head">
          <div className="pdp-lightbox-title">
            <strong>{productName}</strong>
            {productImages.length > 1 && (
              <span>
                {safeActiveImageIdx + 1} / {productImages.length}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pdp-lightbox-close"
            aria-label="Close fullscreen viewer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="pdp-lightbox-stage">
          {productImages.length > 1 && (
            <button
              type="button"
              onClick={() => onStepImage(-1)}
              className="pdp-stage-nav-btn prev"
              aria-label="Previous image"
            >
              <ChevronLeft size={18} />
            </button>
          )}

          <img
            src={activeImageUrl}
            alt={`${productName} view ${safeActiveImageIdx + 1}`}
          />

          {productImages.length > 1 && (
            <button
              type="button"
              onClick={() => onStepImage(1)}
              className="pdp-stage-nav-btn next"
              aria-label="Next image"
            >
              <ChevronRight size={18} />
            </button>
          )}
        </div>

        {productImages.length > 1 && (
          <div className="pdp-lightbox-thumbs">
            {productImages.map((imgUrl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectImage(idx)}
                aria-label={`View image ${idx + 1}`}
                className={`pdp-thumb-btn ${safeActiveImageIdx === idx ? 'active' : ''}`}
              >
                <img src={imgUrl} alt={`${productName} thumbnail ${idx + 1}`} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
