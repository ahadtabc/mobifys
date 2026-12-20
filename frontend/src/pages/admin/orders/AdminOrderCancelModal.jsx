// AdminOrderCancelModal: confirmation dialog for cancelling an entire order group or a single order item

import { useEffect, useState } from 'react';
import { XCircle } from 'lucide-react';
import { formatINR } from '@/utils/formatters';
import '@/styles/adminConfirmModal.css';

export default function AdminOrderCancelModal({
  order,
  mode = 'order',
  item = null,
  selectedItems = [],
  saving = false,
  onClose,
  onConfirm,
}) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [saving, onClose]);

  if (!order) return null;

  const isItem = mode === 'item' && Boolean(item);
  const isSelected = mode === 'selected' && selectedItems.length > 0;
  const activeCount = (order.items || []).filter(
    (entry) => String(entry?.status || 'Active').toLowerCase() !== 'cancelled'
  ).length;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!saving) {
      onConfirm(reason.trim());
    }
  };

  return (
    <div
      className="block-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="block-modal-card"
        style={{ maxWidth: '420px' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-cancel-order-title"
      >
        <div
          className="block-modal-icon"
          style={{
            background: '#fef2f2',
            borderColor: '#fecaca',
            color: '#dc2626',
          }}
        >
          <XCircle size={23} />
        </div>

        <h2 id="admin-cancel-order-title">
          {isItem
            ? 'Cancel Order Item?'
            : isSelected && selectedItems.length < activeCount
              ? `Cancel ${selectedItems.length} Selected Items?`
              : 'Cancel Entire Order?'}
        </h2>

        <p>
          {isItem ? (
            <>
              Cancel <strong>{item.name}</strong> (Qty {item.quantity || 1} •{' '}
              {formatINR(item.lineTotal || 0)}) from order{' '}
              <strong>{order.orderNumber}</strong>? Stock will be restored automatically.
            </>
          ) : isSelected && selectedItems.length < activeCount ? (
            <>
              Cancel {selectedItems.length} selected{' '}
              {selectedItems.length === 1 ? 'item' : 'items'} (
              <strong>{selectedItems.map((i) => i.name).join(', ')}</strong>) from order{' '}
              <strong>{order.orderNumber}</strong>? Stock will be restored automatically.
            </>
          ) : (
            <>
              Cancel all {activeCount} active {activeCount === 1 ? 'item' : 'items'} in order{' '}
              <strong>{order.orderNumber}</strong>? Stock will be restored and this order will be
              marked Cancelled.
            </>
          )}
        </p>

        <div style={{ marginTop: '14px' }}>
          <label
            htmlFor="admin-cancel-reason"
            style={{
              display: 'block',
              fontSize: '11.5px',
              fontWeight: 600,
              color: '#374151',
              marginBottom: '6px',
            }}
          >
            Cancellation Reason (optional)
          </label>
          <textarea
            id="admin-cancel-reason"
            rows={2}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={saving}
            placeholder="Defaults to 'Cancelled by Admin' if left blank"
            style={{
              width: '100%',
              padding: '9px 11px',
              borderRadius: '10px',
              border: '1px solid #d1d5db',
              fontSize: '12.5px',
              fontFamily: 'inherit',
              resize: 'vertical',
              outline: 'none',
            }}
          />
        </div>

        <div className="block-modal-actions">
          <button
            type="button"
            className="block-modal-cancel"
            onClick={onClose}
            disabled={saving}
          >
            Keep Order
          </button>
          <button
            type="submit"
            className="block-modal-confirm"
            style={{ background: '#dc2626', borderColor: '#dc2626' }}
            disabled={saving}
          >
            {saving
              ? 'Cancelling...'
              : isItem
                ? 'Confirm Cancel Item'
                : isSelected && selectedItems.length < activeCount
                  ? `Cancel ${selectedItems.length} Selected`
                  : 'Confirm Cancel Order'}
          </button>
        </div>
      </form>
    </div>
  );
}
