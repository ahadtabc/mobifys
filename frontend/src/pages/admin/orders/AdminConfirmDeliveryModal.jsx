import { PackageCheck } from 'lucide-react';

/**
 * Confirmation dialog before marking an order as Delivered and paid.
 */
export default function AdminConfirmDeliveryModal({ order, saving, onCancel, onConfirm }) {
  return (
    <div
      className="block-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onCancel();
        }
      }}
    >
      <div
        className="block-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="deliver-confirm-title"
        aria-describedby="deliver-confirm-desc"
      >
        <div
          className="block-modal-icon"
          style={{
            background: '#ecfdf5',
            borderColor: '#a7f3d0',
            color: '#059669',
          }}
        >
          <PackageCheck size={23} />
        </div>
        <h2 id="deliver-confirm-title">Mark Order as Delivered?</h2>
        <p id="deliver-confirm-desc">
          This will finalize order <strong>{order.orderNumber}</strong> and mark{' '}
          {order.paymentMethod || 'COD'} payment as Paid. This action cannot be undone.
        </p>
        <div className="block-modal-actions">
          <button
            type="button"
            className="block-modal-cancel"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="block-modal-confirm"
            style={{ background: '#059669', borderColor: '#059669' }}
            onClick={onConfirm}
            disabled={saving}
          >
            {saving ? 'Confirming...' : 'Confirm Delivered'}
          </button>
        </div>
      </div>
    </div>
  );
}
