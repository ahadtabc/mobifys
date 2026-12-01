import { useEffect, useRef, useState } from 'react';
import { X, Check, ZoomIn, Maximize2, Minimize2 } from 'lucide-react';
import toast from 'react-hot-toast';
import './ImageCropperModal.css';

export default function ImageCropperModal({
  file,
  cropKey,
  queueCount = 0,
  onCancel,
  onCropped,
}) {
  if (!file) return null;

  const dialogKey =
    cropKey || `${file.name}-${file.size}-${file.lastModified}`;

  return (
    <ImageCropperDialog
      key={dialogKey}
      file={file}
      queueCount={queueCount}
      onCancel={onCancel}
      onCropped={onCropped}
    />
  );
}

function ImageCropperDialog({ file, queueCount, onCancel, onCropped }) {
  const [imageSrc, setImageSrc] = useState('');
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imgDimensions, setImgDimensions] = useState({ width: 1, height: 1 });
  const [viewportSize, setViewportSize] = useState({ width: 320, height: 320 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [processing, setProcessing] = useState(false);

  const imgRef = useRef(null);
  const viewportRef = useRef(null);
  const backdropPointerDownRef = useRef(false);

  // Load selected file via FileReader so React StrictMode double-mounts never hit a revoked blob URL
  useEffect(() => {
    let cancelled = false;
    const reader = new FileReader();

    reader.onload = () => {
      if (!cancelled && typeof reader.result === 'string') {
        setImageSrc(reader.result);
      }
    };

    reader.onerror = () => {
      if (!cancelled) {
        toast.error('Unable to read the selected image file');
        onCancel();
      }
    };

    reader.readAsDataURL(file);

    return () => {
      cancelled = true;
      if (reader.readyState === FileReader.LOADING) {
        reader.abort();
      }
    };
  }, [file, onCancel]);

  // Measure actual rendered crop viewport so responsive screens crop pixel-accurately
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(120, Math.round(entry.contentRect.width));
      const h = Math.max(120, Math.round(entry.contentRect.height));
      setViewportSize({ width: w, height: h });
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, [aspectRatio]);

  const viewportW = viewportSize.width;
  const viewportH = viewportSize.height;

  const coverScale = Math.max(
    viewportW / imgDimensions.width,
    viewportH / imgDimensions.height
  );
  const containScale = Math.min(
    viewportW / imgDimensions.width,
    viewportH / imgDimensions.height
  );

  const fitZoom = Math.min(
    1,
    Math.max(0.25, Number((containScale / coverScale).toFixed(3)))
  );
  const minZoom = Math.min(0.4, fitZoom);

  const effectiveScale = coverScale * zoom;
  const renderedW = imgDimensions.width * effectiveScale;
  const renderedH = imgDimensions.height * effectiveScale;

  const clampOffset = (nextX, nextY, nextZoom = zoom) => {
    const scale = coverScale * nextZoom;
    const rW = imgDimensions.width * scale;
    const rH = imgDimensions.height * scale;
    const maxX = Math.abs(rW - viewportW) / 2;
    const maxY = Math.abs(rH - viewportH) / 2;
    return {
      x: Math.min(maxX, Math.max(-maxX, nextX)),
      y: Math.min(maxY, Math.max(-maxY, nextY)),
    };
  };

  const handleImageLoad = (e) => {
    const w = e.currentTarget.naturalWidth || 1;
    const h = e.currentTarget.naturalHeight || 1;
    setImgDimensions({ width: w, height: h });

    const nextCover = Math.max(viewportW / w, viewportH / h);
    const nextContain = Math.min(viewportW / w, viewportH / h);
    const initialFit = Math.min(
      1,
      Math.max(0.25, Number((nextContain / nextCover).toFixed(3)))
    );

    setZoom(initialFit);
    setOffset({ x: 0, y: 0 });
    setImageLoaded(true);
  };

  const handleAspectChange = (nextRatio) => {
    setAspectRatio(nextRatio);
    const nextH = nextRatio === '4:3' ? Math.round((viewportW * 3) / 4) : viewportW;
    setViewportSize({ width: viewportW, height: nextH });

    const nextCover = Math.max(
      viewportW / imgDimensions.width,
      nextH / imgDimensions.height
    );
    const nextContain = Math.min(
      viewportW / imgDimensions.width,
      nextH / imgDimensions.height
    );
    const nextFit = Math.min(
      1,
      Math.max(0.25, Number((nextContain / nextCover).toFixed(3)))
    );
    setZoom(nextFit);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (e) => {
    if (!imageLoaded) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    setOffset(clampOffset(e.clientX - dragStart.x, e.clientY - dragStart.y));
  };

  const handlePointerUp = (e) => {
    if (!dragging) return;
    setDragging(false);
    if (e.currentTarget?.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleZoomChange = (nextZoom) => {
    const clampedZoom = Math.min(3, Math.max(minZoom, nextZoom));
    setZoom(clampedZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom));
  };

  const handleWheelZoom = (e) => {
    if (!imageLoaded) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    handleZoomChange(Number((zoom + delta).toFixed(3)));
  };

  const handleConfirmCrop = () => {
    const img = imgRef.current;
    if (!img || !imageLoaded || processing) return;

    const naturalW = img.naturalWidth || imgDimensions.width;
    const naturalH = img.naturalHeight || imgDimensions.height;
    if (!naturalW || !naturalH) {
      toast.error('Image is still loading');
      return;
    }

    setProcessing(true);

    const outputW = 1000;
    const outputH = aspectRatio === '4:3' ? 750 : 1000;
    const canvas = document.createElement('canvas');
    canvas.width = outputW;
    canvas.height = outputH;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      setProcessing(false);
      toast.error('Canvas rendering is unavailable in this browser');
      return;
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outputW, outputH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const imgLeftInViewport = (viewportW - renderedW) / 2 + offset.x;
    const imgTopInViewport = (viewportH - renderedH) / 2 + offset.y;

    const destScale = outputW / viewportW;
    const destX = imgLeftInViewport * destScale;
    const destY = imgTopInViewport * destScale;
    const destW = renderedW * destScale;
    const destH = renderedH * destScale;

    ctx.drawImage(img, 0, 0, naturalW, naturalH, destX, destY, destW, destH);

    const finishWithBlob = (blob, mimeType, ext) => {
      setProcessing(false);
      if (!blob) {
        toast.error('Failed to generate cropped image');
        return;
      }
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'product-image';
      const croppedFile = new File([blob], `${baseName}-cropped.${ext}`, {
        type: mimeType,
      });
      onCropped(croppedFile, URL.createObjectURL(croppedFile));
    };

    canvas.toBlob(
      (webpBlob) => {
        if (webpBlob) {
          finishWithBlob(webpBlob, 'image/webp', 'webp');
          return;
        }
        canvas.toBlob(
          (pngBlob) => finishWithBlob(pngBlob, 'image/png', 'png'),
          'image/png'
        );
      },
      'image/webp',
      0.92
    );
  };

  return (
    <div
      className="crop-modal-backdrop"
      onPointerDown={(e) => {
        backdropPointerDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        const startedOnBackdrop = backdropPointerDownRef.current;
        backdropPointerDownRef.current = false;
        if (startedOnBackdrop && e.target === e.currentTarget && !processing) {
          onCancel();
        }
      }}
    >
      <div className="crop-modal-card" role="dialog" aria-modal="true">
        <div className="crop-modal-header">
          <div>
            <h3>
              Crop &amp; Resize Image ({aspectRatio === '4:3' ? '1000×750' : '1000×1000'})
            </h3>
            {queueCount > 1 && (
              <span className="crop-queue-badge">{queueCount} images remaining in queue</span>
            )}
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            className="crop-modal-close"
            aria-label="Close cropper"
          >
            <X size={18} />
          </button>
        </div>

        <div className="crop-stage-wrap">
          <div
            ref={viewportRef}
            className={`crop-viewport ${aspectRatio === '4:3' ? 'ratio-4-3' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheelZoom}
          >
            {imageSrc ? (
              <img
                ref={imgRef}
                src={imageSrc}
                alt="Crop target"
                draggable={false}
                onLoad={handleImageLoad}
                onError={() => {
                  toast.error('Failed to preview image');
                  onCancel();
                }}
                style={{
                  position: 'absolute',
                  width: `${renderedW}px`,
                  height: `${renderedH}px`,
                  left: `${(viewportW - renderedW) / 2 + offset.x}px`,
                  top: `${(viewportH - renderedH) / 2 + offset.y}px`,
                  maxWidth: 'none',
                  pointerEvents: 'none',
                  opacity: imageLoaded ? 1 : 0,
                }}
              />
            ) : (
              <div className="crop-stage-loading">Loading image...</div>
            )}

            <div className="crop-grid-guides" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>

          <span className="crop-stage-hint">
            Drag to position • Scroll or use slider to zoom
          </span>
        </div>

        <div className="crop-controls">
          <div className="crop-control-row">
            <span>Aspect Ratio</span>
            <div className="crop-ratio-pills">
              <button
                type="button"
                className={`crop-ratio-btn ${aspectRatio === '1:1' ? 'active' : ''}`}
                onClick={() => handleAspectChange('1:1')}
              >
                1:1 Square
              </button>
              <button
                type="button"
                className={`crop-ratio-btn ${aspectRatio === '4:3' ? 'active' : ''}`}
                onClick={() => handleAspectChange('4:3')}
              >
                4:3 Standard
              </button>
            </div>
          </div>

          <div className="crop-control-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <ZoomIn size={14} /> Zoom
            </span>
            <input
              type="range"
              min={minZoom}
              max="3"
              step="0.02"
              value={zoom}
              disabled={!imageLoaded}
              onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
            />
            <span style={{ minWidth: '40px', textAlign: 'right' }}>{zoom.toFixed(2)}x</span>
          </div>

          <div className="crop-control-row">
            <span>Quick Framing</span>
            <div className="crop-ratio-pills">
              <button
                type="button"
                className={`crop-ratio-btn ${Math.abs(zoom - fitZoom) < 0.02 ? 'active' : ''}`}
                disabled={!imageLoaded}
                onClick={() => {
                  setZoom(fitZoom);
                  setOffset({ x: 0, y: 0 });
                }}
              >
                <Minimize2 size={12} /> Fit Whole
              </button>
              <button
                type="button"
                className={`crop-ratio-btn ${Math.abs(zoom - 1) < 0.02 ? 'active' : ''}`}
                disabled={!imageLoaded}
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
              >
                <Maximize2 size={12} /> Fill Frame
              </button>
            </div>
          </div>
        </div>

        <div className="crop-modal-footer">
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            className="btn-secondary-outline"
          >
            Skip / Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmCrop}
            disabled={!imageLoaded || processing}
            className="btn-add-category"
          >
            <Check size={15} /> {processing ? 'Processing...' : 'Apply Crop'}
          </button>
        </div>
      </div>
    </div>
  );
}
