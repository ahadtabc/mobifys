// React Component: Image Cropper Modal

import { useCallback, useEffect, useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import 'react-easy-crop/react-easy-crop.css';
import { X, Check, ZoomIn, Maximize2, Minimize2 } from 'lucide-react';
import toast from 'react-hot-toast';
import '@/styles/components/admin/modals/ImageCropperModal.css';

// --- Helper Functions ---
const createImageElement = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });

// --- Modal Wrapper Component ---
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

// --- Inner Dialog Component ---
function ImageCropperDialog({ file, queueCount, onCancel, onCropped }) {
  // --- Component State & Hooks ---
  const [imageSrc, setImageSrc] = useState('');
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imgDimensions, setImgDimensions] = useState({ width: 1, height: 1 });
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [processing, setProcessing] = useState(false);

  const backdropPointerDownRef = useRef(false);

  // --- Load Data / Side Effects (useEffect) ---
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

  // --- Zoom & Framing Calculations ---
  const numericAspect = aspectRatio === '4:3' ? 4 / 3 : 1;

  const computeFitZoom = (natW, natH, targetAspect) => {
    if (!natW || !natH) return 1;
    const imgRatio = natW / natH;
    const ratioFit = Math.min(targetAspect / imgRatio, imgRatio / targetAspect);
    return Math.min(1, Math.max(0.25, Number(ratioFit.toFixed(3))));
  };

  const fitZoom = computeFitZoom(
    imgDimensions.width,
    imgDimensions.height,
    numericAspect
  );
  const minZoom = Math.min(0.4, fitZoom);

  // --- Event Handlers (Clicks / Crop Actions) ---
  const handleMediaLoaded = (mediaSize) => {
    const natW = mediaSize.naturalWidth || 1;
    const natH = mediaSize.naturalHeight || 1;
    setImgDimensions({ width: natW, height: natH });
    const initialFit = computeFitZoom(natW, natH, numericAspect);
    setZoom(initialFit);
    setCrop({ x: 0, y: 0 });
    setImageLoaded(true);
  };

  const handleAspectChange = (nextRatio) => {
    setAspectRatio(nextRatio);
    const nextNumericAspect = nextRatio === '4:3' ? 4 / 3 : 1;
    const nextFit = computeFitZoom(
      imgDimensions.width,
      imgDimensions.height,
      nextNumericAspect
    );
    setZoom(nextFit);
    setCrop({ x: 0, y: 0 });
  };

  const handleCropComplete = useCallback((_, areaPixels) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  const handleConfirmCrop = async () => {
    if (!imageSrc || !imageLoaded || !croppedAreaPixels || processing) return;

    setProcessing(true);

    try {
      const img = await createImageElement(imageSrc);
      const naturalW = img.naturalWidth || imgDimensions.width;
      const naturalH = img.naturalHeight || imgDimensions.height;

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

      const scaleX = outputW / croppedAreaPixels.width;
      const scaleY = outputH / croppedAreaPixels.height;

      ctx.drawImage(
        img,
        0,
        0,
        naturalW,
        naturalH,
        -croppedAreaPixels.x * scaleX,
        -croppedAreaPixels.y * scaleY,
        naturalW * scaleX,
        naturalH * scaleY
      );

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
    } catch {
      setProcessing(false);
      toast.error('Failed to process cropped image');
    }
  };

  // --- UI Render (JSX) ---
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
              Crop &amp; Resize Image ({aspectRatio === '4:3' ? '1000Ã—750' : '1000Ã—1000'})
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
          <div className="crop-easy-stage">
            {imageSrc ? (
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                minZoom={minZoom}
                maxZoom={3}
                aspect={numericAspect}
                objectFit="contain"
                restrictPosition={false}
                showGrid={true}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={handleCropComplete}
                onMediaLoaded={handleMediaLoaded}
                classes={{
                  containerClassName: 'crop-easy-container',
                  cropAreaClassName: 'crop-easy-area',
                }}
              />
            ) : (
              <div className="crop-stage-loading">Loading image...</div>
            )}
          </div>

          <span className="crop-stage-hint">
            Drag to position â€¢ Scroll or use slider to zoom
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
              onChange={(e) => setZoom(parseFloat(e.target.value))}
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
                  setCrop({ x: 0, y: 0 });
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
                  setCrop({ x: 0, y: 0 });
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
