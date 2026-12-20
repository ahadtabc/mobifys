// Shared Component: Review Photo Modal (Archival Specimen UI with Full-Area Zoom, Pan & 3D Tilt)

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Star,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatDate } from '@/utils/formatters';
import './ReviewPhotoModal.css';

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const CLICK_ZOOM = 2.25;

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

function ReviewStars({ rating = 5 }) {
  const numericRating = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  if (!numericRating) return null;

  return (
    <span className="rp-specimen-stars" aria-label={`${numericRating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, idx) => (
        <Star
          key={idx}
          size={13}
          fill={idx < numericRating ? '#ff5722' : 'none'}
          stroke={idx < numericRating ? '#ff5722' : '#cbd5e1'}
        />
      ))}
    </span>
  );
}

function ReviewPhotoModalBody({
  photoList,
  initialIndex = 0,
  productName = '',
  reviewerName = '',
  rating = 0,
  date = '',
  caption = '',
  badgeLabel = 'CUSTOMER PHOTO',
  onClose,
}) {
  const total = photoList.length;
  const [activeIdx, setActiveIdx] = useState(
    Math.min(Math.max(initialIndex, 0), Math.max(total - 1, 0))
  );
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const canvasRef = useRef(null);
  const imgRef = useRef(null);
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const suppressNextClickRef = useRef(false);

  const safeIdx = Math.min(activeIdx, Math.max(total - 1, 0));
  const currentUrl = photoList[safeIdx] || '';

  // Compute exact rendered bounds of the image inside the canvas (accounting for object-fit: contain)
  const getPanLimits = useCallback((targetZoom) => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || targetZoom <= MIN_ZOOM) {
      return { maxX: 0, maxY: 0 };
    }

    const boxW = canvas.clientWidth;
    const boxH = canvas.clientHeight;
    if (!boxW || !boxH) return { maxX: 0, maxY: 0 };

    const natW = img.naturalWidth || boxW;
    const natH = img.naturalHeight || boxH;
    const imgRatio = natW / natH;
    const boxRatio = boxW / boxH;

    const renderedW = imgRatio > boxRatio ? boxW : boxH * imgRatio;
    const renderedH = imgRatio > boxRatio ? boxW / imgRatio : boxH;

    return {
      maxX: Math.max(0, (renderedW * targetZoom - boxW) / 2),
      maxY: Math.max(0, (renderedH * targetZoom - boxH) / 2),
    };
  }, []);

  const clampPan = useCallback(
    (x, y, targetZoom) => {
      const { maxX, maxY } = getPanLimits(targetZoom);
      return {
        x: clamp(x, -maxX, maxX),
        y: clamp(y, -maxY, maxY),
      };
    },
    [getPanLimits]
  );

  const resetView = useCallback(() => {
    setZoom(MIN_ZOOM);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
  }, []);

  const applyZoomAtPoint = useCallback(
    (nextZoomRaw, clientX = null, clientY = null) => {
      const nextZoom = Number(clamp(nextZoomRaw, MIN_ZOOM, MAX_ZOOM).toFixed(2));
      if (nextZoom <= MIN_ZOOM) {
        resetView();
        return;
      }

      const canvas = canvasRef.current;
      let nextPan = pan;

      if (canvas && clientX !== null && clientY !== null) {
        const rect = canvas.getBoundingClientRect();
        const offsetX = clientX - (rect.left + rect.width / 2);
        const offsetY = clientY - (rect.top + rect.height / 2);
        const ratio = nextZoom / zoom;
        nextPan = {
          x: offsetX - (offsetX - pan.x) * ratio,
          y: offsetY - (offsetY - pan.y) * ratio,
        };
      }

      setZoom(nextZoom);
      setPan(clampPan(nextPan.x, nextPan.y, nextZoom));
    },
    [clampPan, pan, resetView, zoom]
  );

  const stepPhoto = useCallback(
    (delta) => {
      if (total <= 1) return;
      setActiveIdx((prev) => (((prev + delta) % total) + total) % total);
      resetView();
    },
    [resetView, total]
  );

  const zoomStateRef = useRef({ zoom, applyZoomAtPoint });
  useEffect(() => {
    zoomStateRef.current = { zoom, applyZoomAtPoint };
  }, [zoom, applyZoomAtPoint]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const handleNativeWheel = (event) => {
      event.preventDefault();
      const step = event.deltaY < 0 ? 0.35 : -0.35;
      const { zoom: curZoom, applyZoomAtPoint: zoomFn } = zoomStateRef.current;
      zoomFn(curZoom + step, event.clientX, event.clientY);
    };

    canvas.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleNativeWheel);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose?.();
      } else if (event.key === 'ArrowLeft') {
        stepPhoto(-1);
      } else if (event.key === 'ArrowRight') {
        stepPhoto(1);
      } else if (event.key === '+' || event.key === '=') {
        applyZoomAtPoint(zoom + 0.5);
      } else if (event.key === '-') {
        applyZoomAtPoint(zoom - 0.5);
      } else if (event.key === '0') {
        resetView();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [applyZoomAtPoint, onClose, resetView, stepPhoto, zoom]);

  const handlePointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    if (zoom <= MIN_ZOOM) return;

    dragRef.current = {
      active: true,
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    setIsDragging(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event) => {
    if (!dragRef.current.active) return;

    const dx = event.clientX - dragRef.current.startX;
    const dy = event.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 4) {
      dragRef.current.moved = true;
    }

    setPan(clampPan(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
  };

  const handlePointerUp = () => {
    if (!dragRef.current.active) return;
    if (dragRef.current.moved) {
      suppressNextClickRef.current = true;
    }
    dragRef.current.active = false;
    setIsDragging(false);
  };

  const handleImageClick = (event) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    if (zoom > MIN_ZOOM) {
      resetView();
    } else {
      applyZoomAtPoint(CLICK_ZOOM, event.clientX, event.clientY);
    }
  };

  const isZoomed = zoom > MIN_ZOOM;
  const formattedDate = date ? formatDate(date) : '';
  const metaParts = [reviewerName, formattedDate].filter(Boolean).join(' • ');
  const headline = caption || productName || 'Customer Review Photo';

  return (
    <div
      className="rp-specimen-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className="rp-specimen-card"
        role="dialog"
        aria-modal="true"
        aria-label={headline}
        style={{
          transform: isZoomed
            ? undefined
            : `perspective(1100px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
        onMouseMove={(event) => {
          if (isZoomed) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const nx = (event.clientX - rect.left) / rect.width - 0.5;
          const ny = (event.clientY - rect.top) / rect.height - 0.5;
          setTilt({
            rx: Number((-ny * 4).toFixed(2)),
            ry: Number((nx * 5).toFixed(2)),
          });
        }}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      >
        <button
          type="button"
          className="rp-specimen-close"
          onClick={onClose}
          aria-label="Close review photo preview"
        >
          <X size={16} />
        </button>

        <div className="rp-specimen-frame">
          {badgeLabel && (
            <span className="rp-specimen-stamp">
              <Camera size={12} /> {badgeLabel}
            </span>
          )}

          <div
            ref={canvasRef}
            className={`rp-specimen-canvas${isZoomed ? ' is-zoomed' : ''}${isDragging ? ' is-dragging' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <img
              ref={imgRef}
              src={currentUrl}
              alt={headline}
              referrerPolicy="no-referrer"
              draggable={false}
              className="rp-specimen-img"
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transition: isDragging ? 'none' : 'transform 0.16s ease-out',
              }}
              onClick={handleImageClick}
              title={
                isZoomed
                  ? 'Drag to inspect any area • Click or scroll to zoom'
                  : 'Click any spot or scroll to zoom in'
              }
            />
          </div>

          <div className="rp-specimen-zoom-bar" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => applyZoomAtPoint(zoom - 0.5)}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Zoom out"
              title="Zoom out"
            >
              <ZoomOut size={13} />
            </button>
            <span className="rp-specimen-zoom-readout">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => applyZoomAtPoint(zoom + 0.5)}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoom in"
              title="Zoom in"
            >
              <ZoomIn size={13} />
            </button>
            {isZoomed && (
              <button
                type="button"
                onClick={resetView}
                aria-label="Reset zoom"
                title="Reset view"
              >
                <RotateCcw size={12} />
              </button>
            )}
          </div>
        </div>

        <div className="rp-specimen-plaque">
          <div className="rp-specimen-info">
            <div className="rp-specimen-headline">{headline}</div>
            {(rating > 0 || metaParts) && (
              <div className="rp-specimen-meta">
                <ReviewStars rating={rating} />
                {metaParts && <span>{metaParts}</span>}
              </div>
            )}
          </div>

          {total > 1 && (
            <div className="rp-specimen-nav">
              <button
                type="button"
                onClick={() => stepPhoto(-1)}
                aria-label="Previous review photo"
              >
                <ChevronLeft size={16} />
              </button>
              <span>
                {safeIdx + 1}/{total}
              </span>
              <button
                type="button"
                onClick={() => stepPhoto(1)}
                aria-label="Next review photo"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ReviewPhotoModal({
  isOpen,
  imageUrl = '',
  images = [],
  initialIndex = 0,
  productName = '',
  reviewerName = '',
  rating = 0,
  date = '',
  caption = '',
  badgeLabel = 'CUSTOMER PHOTO',
  onClose,
}) {
  const normalizedList = images?.length
    ? images.filter(Boolean)
    : imageUrl
      ? [imageUrl]
      : [];

  const openFlag = typeof isOpen === 'boolean' ? isOpen : normalizedList.length > 0;
  if (!openFlag || normalizedList.length === 0) return null;

  return (
    <ReviewPhotoModalBody
      key={`${normalizedList.join('|')}#${initialIndex}`}
      photoList={normalizedList}
      initialIndex={initialIndex}
      productName={productName}
      reviewerName={reviewerName}
      rating={rating}
      date={date}
      caption={caption}
      badgeLabel={badgeLabel}
      onClose={onClose}
    />
  );
}
