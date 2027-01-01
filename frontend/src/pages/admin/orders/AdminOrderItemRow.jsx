import { Check, Package, Split, XCircle } from 'lucide-react';
import { normalizeOrderStatus } from '@/pages/user/account/components/orderTimelineVariants';
import { formatINR, getOrderStatusBadgeStyle } from '@/utils/formatters';
import ProductStatusSpineDropdown from './ProductStatusSpineDropdown';
import { getItemKey } from './orderDetailsHelpers';

/**
 * Renders one item row inside Admin OrderDetailsPage with selection, status control, and cancel action.
 */
export default function AdminOrderItemRow({
  order,
  item,
  normalizedStatus,
  isFinalized,
  isPartialSelection,
  selectedItemIds,
  saving,
  onToggleSelectItem,
  onApplyItemStatusUpdate,
  onRequestCancelItem,
}) {
  const itemKey = getItemKey(item);
  const isItemCancelled = order.status === 'Cancelled' || item.status === 'Cancelled';
  const canCancelThisItem = !isFinalized && !isItemCancelled;
  const isItemSelected = !isItemCancelled && selectedItemIds.includes(itemKey);
  const effectiveItemStatus = normalizeOrderStatus(item.fulfillmentStatus || order.status);
  const isSeparateStage = !isItemCancelled && effectiveItemStatus !== normalizedStatus;

  return (
    <div
      className={`aos-item-row has-select ${isItemCancelled ? 'is-cancelled' : ''} ${
        isPartialSelection && isItemSelected ? 'is-selected-partial' : ''
      } ${isSeparateStage ? 'has-branch-cap' : ''}`}
    >
      {isSeparateStage && (
        <span className="aos-branch-cap-badge">
          <Split size={10} />
          Branched Order
        </span>
      )}
      <div className="aos-item-thumb">
        {item.image ? <img src={item.image} alt={item.name} loading="lazy" /> : <Package size={16} />}
      </div>
      <div className="aos-item-copy">
        <strong title={item.name}>{item.name}</strong>
        <span>
          {[item.selectedColor, item.selectedTier].filter(Boolean).join(' • ') || 'Standard'}
        </span>
        {item.sku && <span className="aos-item-sku">{item.sku}</span>}
        {item.cancellationReason && (
          <span style={{ color: '#dc2626', marginTop: '2px' }}>
            Reason: {item.cancellationReason}
          </span>
        )}
        {item.returnReason && (
          <span style={{ color: '#7c3aed', marginTop: '2px' }}>
            Return reason: {item.returnReason}
          </span>
        )}
      </div>
      {!isItemCancelled && (
        <div className="aos-item-stage-col">
          {!isFinalized && isItemSelected ? (
            <ProductStatusSpineDropdown
              order={order}
              item={item}
              effectiveStatus={effectiveItemStatus}
              disabled={saving}
              onSelectStatus={(nextVal) => onApplyItemStatusUpdate(nextVal, [itemKey])}
            />
          ) : (
            <span
              className="aos-status-pill"
              style={{
                ...getOrderStatusBadgeStyle(effectiveItemStatus),
                padding: '3px 9px',
                fontSize: '10.5px',
              }}
            >
              {effectiveItemStatus}
            </span>
          )}
        </div>
      )}
      <div className="aos-item-qty" aria-label={`Quantity ${item.quantity}`}>
        <span className="aos-qty-label">QTY</span>
        <strong className="aos-qty-val">{item.quantity}</strong>
      </div>
      <div className="aos-item-total">
        <strong>{isItemCancelled ? '₹0' : formatINR(item.lineTotal)}</strong>
        <small>
          {item.quantity > 1
            ? `${item.quantity} × ${formatINR(item.salePrice)}`
            : `${formatINR(item.salePrice)} each`}
        </small>
      </div>
      <div className="aos-item-action">
        {canCancelThisItem ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => onRequestCancelItem(item)}
            className="aos-item-cancel-btn"
            title={`Cancel ${item.name}`}
          >
            <XCircle size={12} /> Cancel
          </button>
        ) : isItemCancelled || (item.status && item.status !== 'Active') ? (
          <span
            className="aos-status-pill"
            style={{
              ...getOrderStatusBadgeStyle(
                item.status && item.status !== 'Active' ? item.status : 'Cancelled'
              ),
              padding: '4px 10px',
              fontSize: '11px',
            }}
          >
            {item.status && item.status !== 'Active' ? item.status : 'Cancelled'}
          </span>
        ) : null}
      </div>
      <div className="aos-item-check">
        <label className={`aos-check-label ${isFinalized || isItemCancelled ? 'is-disabled' : ''}`}>
          <input
            type="checkbox"
            className="aos-check-native"
            checked={isItemSelected}
            disabled={isFinalized || isItemCancelled}
            onChange={() => onToggleSelectItem(itemKey)}
            aria-label={isItemCancelled ? `${item.name} is cancelled` : `Select ${item.name}`}
          />
          <span
            className={`aos-check-box ${isItemSelected ? 'is-checked' : ''} ${
              isFinalized || isItemCancelled ? 'is-disabled' : ''
            }`}
            aria-hidden="true"
          >
            {isItemSelected && <Check size={12} strokeWidth={3} />}
          </span>
        </label>
      </div>
    </div>
  );
}
