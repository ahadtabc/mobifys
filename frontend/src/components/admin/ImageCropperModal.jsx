import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Check, ZoomIn } from 'lucide-react';
import './ImageCropperModal.css';

export default function ImageCropperModal({ file, onCancel, onCropped }) {
  if (!file) return null;
  const fileKey = `${file.name}-${file.size}-${file.lastModified}`;
  return (
    <ImageCropperDialog
      key={fileKey}
      file={file}
      onCancel={onCancel}
      onCropped={onCropped}
    />
  );
}

function ImageCropperDialog({ file, onCancel, onCropped }) {
  const imageSrc = useMemo(() => URL.createObjectURL(file), [file]);
  const [imgDimensions, setImgDimensions] = useState({ width: 1, height: 1 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [processing, setProcessing] = useState(false);

  const imgRef = useRef(null);

  useEffect(() => {
    return () => URL.revokeObjectURL(imageSrc);
  }, [imageSrc]);

  const viewportW = 320;
  const viewportH = aspectRatio === '4:3' ? 240 : 320;

  const baseScale = Math.max(
    viewportW / imgDimensions.width,
    viewportH / imgDimensions.height
  );
  const effectiveScale = baseScale * zoom;
  const renderedW = imgDimensions.width * effectiveScale;
  const renderedH = imgDimensions.height * effectiveScale;

  const clampOffset = (nextX, nextY, scale = effectiveScale) => {
    const rW = imgDimensions.width * scale;
    const rH = imgDimensions.height * scale;
    const maxX = Math.max(0, (rW - viewportW) / 2);
    const maxY = Math.max(0, (rH - viewportH) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nextX)),
      y: Math.min(maxY, Math.max(-maxY, nextY)),
    };
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    setDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    setOffset(clampOffset(e.clientX - dragStart.x, e.clientY - dragStart.y));
  };

  const handlePointerUp = () => setDragging(false);

  const handleZoomChange = (nextZoom) => {
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, baseScale * nextZoom));
  };

  const handleConfirmCrop = () => {
    const img = imgRef.current;
    if (!img) return;
    setProcessing(true);

    const outputW = 1000;
    const outputH = aspectRatio === '4:3' ? 750 : 1000;
    const canvas = document.createElement('canvas');
    canvas.width = outputW;
    canvas.height = outputH;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outputW, outputH);

    const imgLeftInViewport = (viewportW - renderedW) / 2 + offset.x;
    const imgTopInViewport = (viewportH - renderedH) / 2 + offset.y;

    const srcX = Math.max(0, -imgLeftInViewport / effectiveScale);
    const srcY = Math.max(0, -imgTopInViewport / effectiveScale);
    const srcW = Math.min(imgDimensions.width - srcX, viewportW / effectiveScale);
    const srcH = Math.min(imgDimensions.height - srcY, viewportH / effectiveScale);

    ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, outputW, outputH);

    canvas.toBlob(
      (blob) => {
        setProcessing(false);
        if (!blob) return;
        const baseName = file.name.replace(/\.[^.]+$/, '') || 'product-image';
        const croppedFile = new File([blob], `${baseName}-cropped.webp`, {
          type: 'image/webp',
        });
        onCropped(croppedFile, URL.createObjectURL(croppedFile));
      },
      'image/webp',
      0.9
    );
  };

  return (
    <div className="crop-modal-backdrop" onPointerUp={handlePointerUp}>
      <div className="crop-modal-card" role="dialog" aria-modal="true">
        <div className="crop-modal-header">
          <h3>Crop & Resize Product Image ({aspectRatio === '4:3' ? '1000×750' : '1000×1000'})</h3>
          <button type="button" onClick={onCancel} className="crop-modal-close">
            <X size={18} />
          </button>
        </div>

        <div className="crop-stage-wrap">
          <div
            className={`crop-viewport ${aspectRatio === '4:3' ? 'ratio-4-3' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
          >
            {imageSrc && (
              <img
                ref={imgRef}
                src={imageSrc}
                alt="Crop target"
                draggable={false}
                onLoad={(e) => {
                  setImgDimensions({
                    width: e.currentTarget.naturalWidth || 1,
                    height: e.currentTarget.naturalHeight || 1,
                  });
                }}
                style={{
                  position: 'absolute',
                  width: `${renderedW}px`,
                  height: `${renderedH}px`,
                  left: `${(viewportW - renderedW) / 2 + offset.x}px`,
                  top: `${(viewportH - renderedH) / 2 + offset.y}px`,
                  maxWidth: 'none',
                  pointerEvents: 'none',
                }}
              />
            )}
          </div>
          <span className="crop-stage-hint">Drag image to reposition • Auto-resized on save</span>
        </div>

        <div className="crop-controls">
          <div className="crop-control-row">
            <span>Aspect Ratio</span>
            <div className="crop-ratio-pills">
              <button
                type="button"
                className={`crop-ratio-btn ${aspectRatio === '1:1' ? 'active' : ''}`}
                onClick={() => {
                  setAspectRatio('1:1');
                  setOffset({ x: 0, y: 0 });
                }}
              >
                1:1 Square
              </button>
              <button
                type="button"
                className={`crop-ratio-btn ${aspectRatio === '4:3' ? 'active' : ''}`}
                onClick={() => {
                  setAspectRatio('4:3');
                  setOffset({ x: 0, y: 0 });
                }}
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
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
            />
            <span style={{ minWidth: '38px', textAlign: 'right' }}>{zoom.toFixed(1)}x</span>
          </div>
        </div>

        <div className="crop-modal-footer">
          <button type="button" onClick={onCancel} className="btn-secondary-outline">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmCrop}
            disabled={processing}
            className="btn-add-category"
          >
            <Check size={15} /> {processing ? 'Processing...' : 'Apply Crop'}
          </button>
        </div>
      </div>
    </div>
  );
}