// Offer Delete Confirmation Modal

import { Trash2 } from 'lucide-react';
import '@/styles/adminConfirmModal.css';

export default function OfferDeleteModal({
  deleteTarget,
  deleting,
  onClose,
  onConfirm,
}) {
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
        <h2>Delete &ldquo;{deleteTarget.title}&rdquo;?</h2>
        <p>This offer will be permanently removed and product prices will update immediately.</p>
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
