// Product Gallery Panel: angle thumbnails, InnerImageZoom stage, and carousel controls

import InnerImageZoom from 'react-inner-image-zoom';
import { ChevronLeft, ChevronRight, Maximize2, ZoomIn } from 'lucide-react';

export default function ProductGalleryPanel({
  productName,
  productImages,
  safeActiveImageIdx,
  activeImageUrl,
  discountPct,
  isImageZoomed,
  setIsImageZoomed,
  onSelectImage,
  onStepImage,
  onOpenLightbox,
}) {
  return (
    <div className="pdp-gallery-panel">
      {productImages.length > 1 && (
        <div className="pdp-thumbs-rail" aria-label="Product angle thumbnails">
          {productImages.map((imgUrl, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectImage(idx)}
              aria-label={`View image ${idx + 1}`}
              aria-current={safeActiveImageIdx === idx ? 'true' : undefined}
              className={`pdp-thumb-btn ${safeActiveImageIdx === idx ? 'active' : ''}`}
            >
              <img
                src={imgUrl}
                alt={`${productName} view ${idx + 1}`}
                loading="lazy"
                decoding="async"
              />
            </button>
          ))}
        </div>
      )}

      <div className="pdp-main-zoom-stage">
        {discountPct > 0 && <span className="pdp-stage-badge">{discountPct}% OFF</span>}

        {activeImageUrl && !isImageZoomed && (
          <button
            type="button"
            onClick={onOpenLightbox}
            className="pdp-stage-expand-btn"
            aria-label="Open fullscreen image viewer"
            title="Expand image"
          >
            <Maximize2 size={14} />
          </button>
        )}

        <InnerImageZoom
          key={activeImageUrl}
          src={activeImageUrl}
          zoomSrc={activeImageUrl}
          zoomType="hover"
          moveType="pan"
          zoomScale={1.5}
          zoomPreload={true}
          hideHint={true}
          className="pdp-inner-zoom"
          imgAttributes={{ alt: productName, decoding: 'async', fetchPriority: 'high' }}
          afterZoomIn={() => setIsImageZoomed(true)}
          afterZoomOut={() => setIsImageZoomed(false)}
        />

        {productImages.length > 1 && !isImageZoomed && (
          <>
            <button
              type="button"
              onClick={() => onStepImage(-1)}
              className="pdp-stage-nav-btn prev"
              aria-label="Previous product image"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => onStepImage(1)}
              className="pdp-stage-nav-btn next"
              aria-label="Next product image"
            >
              <ChevronRight size={16} />
            </button>
          </>
        )}

        {productImages.length > 1 && !isImageZoomed && (
          <span className="pdp-stage-counter">
            {safeActiveImageIdx + 1} / {productImages.length}
          </span>
        )}

        {!isImageZoomed && (
          <span className="pdp-zoom-hint">
            <ZoomIn size={12} /> Hover to inspect
          </span>
        )}
      </div>
    </div>
  );
}
