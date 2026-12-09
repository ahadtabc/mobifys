import { useEffect } from 'react';
import { X } from 'lucide-react';
import './ImagePreviewModal.css';

/**
 * Lightbox modal for previewing a user's profile image in full size.
 */
export default function ImagePreviewModal({ imageUrl, title, subtitle, onClose }) {
  useEffect(() => {
    if (!imageUrl) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [imageUrl, onClose]);

  if (!imageUrl) return null;

  return (
    <div
      className="image-preview-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="image-preview-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="image-preview-title"
      >
        <div className="image-preview-header">
          <div className="image-preview-meta">
            <h2 id="image-preview-title">{title || 'Profile Image'}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="image-preview-close"
            onClick={onClose}
            aria-label="Close image preview"
          >
            <X size={18} />
          </button>
        </div>

        <div className="image-preview-stage">
          <img
            src={imageUrl}
            alt={title ? `${title} profile preview` : 'Profile preview'}
            referrerPolicy="no-referrer"
            className="image-preview-img"
          />
        </div>
      </div>
    </div>
  );
}
