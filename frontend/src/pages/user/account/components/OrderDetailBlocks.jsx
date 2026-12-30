// Order Detail Blocks: ordered items list, return window status, shipping/price cards, and responsive return/cancel modal

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  MapPin,
  Package,
  Phone,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Star,
  Truck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import TimelessLoader from '@/components/common/TimelessLoader';
import RateProductModal from '@/components/user/catalog/RateProductModal';
import { formatINR } from '@/utils/formatters';
import OrderTimelineSpotlight from './OrderTimelineSpotlight';
import { canUserCancelItem, normalizeOrderStatus } from './orderTimelineVariants';

const RETURN_REASONS = [
  'Defective or hardware not working',
  'Damaged product or packaging',
  'Wrong variant, color, or model received',
  'Missing parts or accessories',
  'Performance did not meet expectations',
  'Other reason',
];

const PAYMENT_METHOD_LABELS = {
  COD: 'Cash on Delivery (COD)',
  UPI: 'UPI',
  CARD: 'Credit / Debit Card',
  WALLET: 'Mobifys Wallet',
  RAZORPAY: 'Online (Razorpay)',
};

const formatPaymentMethodLabel = (method) => {
  const key = String(method || 'COD').trim().toUpperCase();
  return PAYMENT_METHOD_LABELS[key] || method || 'COD';
};

export function OrderItemsSection({
  order,
  canCancel,
  isOutForDelivery = false,
  canReturn,
  returnEligibility,
  downloadingItemId = '',
  onDownloadItemInvoice,
  onOpenModal,
}) {
  const [rateProductId, setRateProductId] = useState('');
  const showWindowBadge =
    returnEligibility?.isDelivered &&
    (order.items || []).some(
      (item) => String(item?.status || 'Active').trim().toLowerCase() === 'active'
    );

  const deadlineLabel = returnEligibility?.deadline
    ? returnEligibility.deadline.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '';

  return (
    <div className="account-card" style={{ gap: '14px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' }}>
          <h2>Ordered Items ({order.items?.length || 0})</h2>
          {showWindowBadge && (
            <span
              style={{
                fontSize: '12px',
                fontWeight: 500,
                color: returnEligibility.isWithinWindow ? '#64748b' : '#94a3b8',
              }}
            >
              {returnEligibility.isWithinWindow ? (
                <>
                  Eligible for return until{' '}
                  <strong style={{ color: '#ea580c', fontWeight: 700 }}>{deadlineLabel}</strong>
                </>
              ) : (
                `Return window closed${deadlineLabel ? ` on ${deadlineLabel}` : ''}`
              )}
            </span>
          )}
          {!canCancel && isOutForDelivery && (
            <span className="order-return-window-pill is-closed">
              <Truck size={12} /> Out for delivery — cancellation disabled
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {canCancel && (
            <button
              type="button"
              onClick={() => onOpenModal('order')}
              className="btn-account-outline"
              style={{
                color: '#dc2626',
                borderColor: '#fecaca',
                fontSize: '12px',
                padding: '7px 12px',
              }}
            >
              <XCircle size={14} /> Cancel Order
            </button>
          )}
          {canReturn && (
            <button
              type="button"
              onClick={() => onOpenModal('return')}
              className="btn-account-outline order-return-trigger-btn"
            >
              <RotateCcw size={14} /> Return Order
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gap: '12px' }}>
        {(order.items || []).map((item, idx) => {
          const itemStatus = String(item?.status || 'Active').trim();
          const isItemActive = itemStatus.toLowerCase() === 'active';
          const effectiveItemStatus = normalizeOrderStatus(
            item?.fulfillmentStatus || order.status
          );
          const showCancelItem = canUserCancelItem(order, item);
          const showReturnItem =
            !showCancelItem &&
            isItemActive &&
            effectiveItemStatus === 'Delivered' &&
            Boolean(returnEligibility?.isWithinWindow) &&
            (canReturn || effectiveItemStatus === 'Delivered');
          // Delivered items can be reviewed from My Orders (links to the
          // product page review section, where the form is gated to buyers).
          const showReviewItem = isItemActive && effectiveItemStatus === 'Delivered';
          const itemKey = String(item._id || item.product || '');
          const isDownloadingThisItem = Boolean(
            downloadingItemId && downloadingItemId === itemKey
          );

          return (
            <OrderTimelineSpotlight
              key={item._id || `${item.product}-${idx}`}
              variant="kinetic-laser-rail"
              order={order}
              item={item}
              actionSlot={
                showCancelItem || showReturnItem || showReviewItem || onDownloadItemInvoice ? (
                  <div className="order-item-action-group">
                    {onDownloadItemInvoice && (
                      <button
                        type="button"
                        disabled={Boolean(downloadingItemId)}
                        onClick={() => onDownloadItemInvoice(item)}
                        className="btn-account-outline"
                        style={{
                          padding: '5px 10px',
                          fontSize: '11.5px',
                        }}
                      >
                        <Download size={12} />
                        {isDownloadingThisItem ? 'Preparing...' : 'Invoice'}
                      </button>
                    )}
                    {showCancelItem ? (
                      <button
                        type="button"
                        onClick={() => onOpenModal('item', item)}
                        className="btn-account-outline"
                        style={{
                          padding: '5px 10px',
                          fontSize: '11.5px',
                          color: '#dc2626',
                          borderColor: '#fecaca',
                        }}
                      >
                        Cancel Item
                      </button>
                    ) : showReturnItem ? (
                      <button
                        type="button"
                        onClick={() => onOpenModal('return-item', item)}
                        className="btn-account-outline order-return-item-btn"
                      >
                        <RotateCcw size={12} /> Return Item
                      </button>
                    ) : null}
                    {showReviewItem && (
                      <button
                        type="button"
                        onClick={() => {
                          const pid =
                            typeof item.product === 'object' ? item.product?._id : item.product;
                          if (pid) setRateProductId(String(pid));
                        }}
                        className="rate-this-product-btn"
                      >
                        Rate this product <Star size={14} fill="currentColor" strokeWidth={0} />
                      </button>
                    )}
                  </div>
                ) : null
              }
            />
          );
        })}
      </div>

      <RateProductModal
        productId={rateProductId}
        onClose={() => setRateProductId('')}
      />
    </div>
  );
}

export function OrderAddressAndSummary({ order }) {
  const isPaid = order.paymentStatus === 'Paid';
  const addr = order.shippingAddress || {};

  return (
    <div className="order-summary-tpo-grid">
      <div className="order-summary-tpo-left">
        <div className="account-card order-summary-panel">
          <h2 className="order-summary-heading">
            <MapPin size={16} color="#ff5722" /> Delivery Address
          </h2>
          <div className="order-summary-addr-copy">
            <div className="order-summary-addr-name">
              <strong>{addr.recipientName || addr.label || 'Customer'}</strong>
              {addr.label && <span className="order-summary-addr-tag">{addr.label}</span>}
            </div>
            {[addr.address, addr.street].filter(Boolean).length > 0 && (
              <p>{[addr.address, addr.street].filter(Boolean).join(', ')}</p>
            )}
            {[addr.city, addr.state, addr.pin].filter(Boolean).length > 0 && (
              <p>{[addr.city, addr.state, addr.pin].filter(Boolean).join(', ')}</p>
            )}
            {addr.phone && (
              <div className="order-summary-phone">
                <Phone size={12} /> <span>{addr.phone}</span>
              </div>
            )}
          </div>
        </div>

        <div className="account-card order-summary-panel">
          <h2 className="order-summary-heading">
            <Wallet size={16} color="#ff5722" /> Payment Details
          </h2>
          <div className="order-payment-rows">
            <div>
              <span>Method</span>
              <strong>{formatPaymentMethodLabel(order.paymentMethod)}</strong>
            </div>
            <div>
              <span>Status</span>
              <span className={`order-payment-status-pill ${isPaid ? 'is-paid' : 'is-pending'}`}>
                {isPaid ? 'Paid' : 'Pending'}
              </span>
            </div>
            <div>
              <span>Amount</span>
              <strong>{formatINR(order.finalTotal || 0)}</strong>
            </div>
            {order.refundCredited && order.refundAmount > 0 && (
              <div>
                <span>Wallet Refund</span>
                <strong style={{ color: '#059669' }}>
                  +{formatINR(order.refundAmount)}
                </strong>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="account-card order-summary-panel order-summary-tpo-right">
        <div>
          <h2 className="order-summary-heading" style={{ marginBottom: '12px' }}>
            <Receipt size={16} color="#ff5722" /> Price Summary
          </h2>
          <div className="order-summary-price-rows">
            <div>
              <span>Subtotal (MRP)</span>
              <span>{formatINR(order.subtotalMrp || 0)}</span>
            </div>
            <div>
              <span>Catalog Discount</span>
              <span style={{ color: '#059669', fontWeight: 600 }}>
                −{formatINR(order.totalDiscount || 0)}
              </span>
            </div>
            {(order.couponDiscount || 0) > 0 && (
              <div>
                <span>Coupon ({order.coupon?.code})</span>
                <span style={{ color: '#059669', fontWeight: 600 }}>
                  −{formatINR(order.couponDiscount)}
                </span>
              </div>
            )}
            <div>
              <span>Taxes (18% GST)</span>
              <span
                style={{
                  color: (order.taxAmount || 0) > 0 ? undefined : '#059669',
                  fontWeight: 600,
                }}
              >
                {(order.taxAmount || 0) > 0 ? formatINR(order.taxAmount) : 'Included'}
              </span>
            </div>
            <div>
              <span>Shipping</span>
              <span style={{ color: '#059669', fontWeight: 600 }}>
                {(order.shippingFee || 0) > 0 ? formatINR(order.shippingFee) : 'FREE'}
              </span>
            </div>
          </div>
        </div>

        <div className="order-summary-total-row">
          <div>
            <strong>Total Amount</strong>
            <small>Incl. 18% GST</small>
          </div>
          <strong>{formatINR(order.finalTotal || 0)}</strong>
        </div>
      </div>
    </div>
  );
}

export function OrderActionModal({
  order,
  actionModal,
  returnDeadline,
  submitting,
  onClose,
  onSubmit,
}) {
  const isReturnModal =
    actionModal?.type === 'return' || actionModal?.type === 'return-item';

  const [selectedReason, setSelectedReason] = useState(
    isReturnModal ? RETURN_REASONS[0] : ''
  );
  const [notes, setNotes] = useState('');
  const [openAccordion, setOpenAccordion] = useState('reason');

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [submitting, onClose]);

  const targetItems = useMemo(() => {
    if (!order || !actionModal) return [];
    if (actionModal.type === 'item' || actionModal.type === 'return-item') {
      return actionModal.item ? [actionModal.item] : [];
    }
    return (order.items || []).filter(
      (item) => String(item?.status || 'Active').trim().toLowerCase() === 'active'
    );
  }, [order, actionModal]);

  const refundEstimate = useMemo(
    () => targetItems.reduce((sum, item) => sum + (Number(item?.lineTotal) || 0), 0),
    [targetItems]
  );

  if (!actionModal) return null;

  const isOtherReason = selectedReason === 'Other reason';
  const trimmedNotes = notes.trim();
  const combinedReturnReason = isOtherReason
    ? trimmedNotes
    : trimmedNotes
      ? `${selectedReason} — ${trimmedNotes}`
      : selectedReason;

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (submitting) return;

    if (isReturnModal) {
      if (!selectedReason) {
        setOpenAccordion('reason');
        return toast.error('Please select a return reason');
      }
      if (isOtherReason && trimmedNotes.length < 5) {
        setOpenAccordion('notes');
        return toast.error('Please describe your return reason (at least 5 characters)');
      }
      if (combinedReturnReason.length < 5) {
        setOpenAccordion('reason');
        return toast.error('Please provide a valid return reason');
      }
      if (combinedReturnReason.length > 500) {
        setOpenAccordion('notes');
        return toast.error('Return reason must be 500 characters or fewer');
      }
      onSubmit(combinedReturnReason);
      return;
    }

    onSubmit(trimmedNotes);
  };

  const modalTitle =
    actionModal.type === 'return'
      ? 'Request Order Return'
      : actionModal.type === 'return-item'
        ? 'Request Item Return'
        : actionModal.type === 'item'
          ? 'Cancel Order Item'
          : 'Cancel Entire Order';

  const deadlineText = returnDeadline
    ? returnDeadline.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '';

  const renderTargetItemsList = () => (
    <div className="order-modal-items-list">
      {targetItems.map((item, idx) => {
        const variantMeta = [
          item.selectedColor || item.variantColor,
          item.selectedTier || item.variantTier,
        ]
          .filter(Boolean)
          .join(' • ');
        return (
          <div key={item._id || `${item.product}-${idx}`} className="order-modal-item-row">
            <div className="order-modal-item-thumb">
              {item.image ? <img src={item.image} alt={item.name} /> : <Package size={16} />}
            </div>
            <div className="order-modal-item-copy">
              <div className="order-modal-item-name" title={item.name}>
                {item.name}
              </div>
              <div className="order-modal-item-meta">
                <span>Qty {item.quantity || 1}</span>
                {variantMeta && <span>• {variantMeta}</span>}
              </div>
            </div>
            <div className="order-modal-item-price">{formatINR(item.lineTotal || 0)}</div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      className="order-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-action-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <form
        onSubmit={handleFormSubmit}
        className={`order-modal-card ${isReturnModal ? 'is-return' : 'is-cancel'}`}
        noValidate
      >
        <div className={`order-modal-header ${isReturnModal ? 'is-return' : 'is-cancel'}`}>
          <div className="order-modal-head-left">
            <div className={`order-modal-icon ${isReturnModal ? 'is-return' : 'is-cancel'}`}>
              {isReturnModal ? <RotateCcw size={18} /> : <XCircle size={18} />}
            </div>
            <div>
              <h3 id="order-action-modal-title">{modalTitle}</h3>
              <div className="order-modal-subtitle">
                <span>Order #{order?.orderNumber}</span>
                {isReturnModal && deadlineText && (
                  <>
                    <span>•</span>
                    <span className="order-modal-policy-tag">
                      <ShieldCheck size={11} /> Eligible until {deadlineText}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="order-modal-close"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        <div className="order-modal-body">
          {isReturnModal ? (
            <>
              {/* Accordion 1: Item(s) to Return */}
              {targetItems.length > 0 && (
                <div className={`order-modal-acc-item ${openAccordion === 'items' ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    aria-expanded={openAccordion === 'items'}
                    onClick={() => setOpenAccordion(openAccordion === 'items' ? '' : 'items')}
                    className="order-modal-acc-trigger"
                  >
                    <span className="order-modal-acc-left">
                      <span className="order-modal-acc-step">1</span>
                      <span>
                        {targetItems.length === 1
                          ? 'Item to Return'
                          : `Items to Return (${targetItems.length})`}
                      </span>
                    </span>
                    <span className="order-modal-acc-right">
                      <span className="order-modal-acc-pill">{formatINR(refundEstimate)}</span>
                      <ChevronDown size={14} className="order-modal-acc-chevron" />
                    </span>
                  </button>

                  {openAccordion === 'items' && (
                    <div className="order-modal-acc-panel">{renderTargetItemsList()}</div>
                  )}
                </div>
              )}

              {/* Accordion 2: Return Reason */}
              <div className={`order-modal-acc-item ${openAccordion === 'reason' ? 'is-open' : ''}`}>
                <button
                  type="button"
                  aria-expanded={openAccordion === 'reason'}
                  onClick={() => setOpenAccordion(openAccordion === 'reason' ? '' : 'reason')}
                  className="order-modal-acc-trigger"
                >
                  <span className="order-modal-acc-left">
                    <span className="order-modal-acc-step is-done">2</span>
                    <span>Return Reason *</span>
                  </span>
                  <span className="order-modal-acc-right">
                    <span className="order-modal-acc-summary">{selectedReason}</span>
                    <ChevronDown size={14} className="order-modal-acc-chevron" />
                  </span>
                </button>

                {openAccordion === 'reason' && (
                  <div className="order-modal-acc-panel">
                    <div className="order-modal-reasons-grid">
                      {RETURN_REASONS.map((preset) => {
                        const selected = selectedReason === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setSelectedReason(preset)}
                            className={`order-modal-reason-btn ${selected ? 'is-selected' : ''}`}
                          >
                            <span className="order-modal-reason-dot" aria-hidden="true">
                              {selected && <CheckCircle2 size={13} />}
                            </span>
                            <span>{preset}</span>
                          </button>
                        );
                      })}
                    </div>
                    {isOtherReason && (
                      <div className="order-modal-other-callout">
                        <span>Please describe the issue in Step 3 before submitting.</span>
                        <button
                          type="button"
                          onClick={() => setOpenAccordion('notes')}
                          className="order-modal-other-jump"
                        >
                          Add Details
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Accordion 3: Notes & Pickup Policy */}
              <div className={`order-modal-acc-item ${openAccordion === 'notes' ? 'is-open' : ''}`}>
                <button
                  type="button"
                  aria-expanded={openAccordion === 'notes'}
                  onClick={() => setOpenAccordion(openAccordion === 'notes' ? '' : 'notes')}
                  className="order-modal-acc-trigger"
                >
                  <span className="order-modal-acc-left">
                    <span className={`order-modal-acc-step ${trimmedNotes ? 'is-done' : ''}`}>3</span>
                    <span>Notes &amp; Pickup Policy</span>
                  </span>
                  <span className="order-modal-acc-right">
                    <span
                      className={
                        isOtherReason && trimmedNotes.length < 5
                          ? 'order-modal-acc-required'
                          : undefined
                      }
                    >
                      {trimmedNotes
                        ? `${trimmedNotes.length} chars`
                        : isOtherReason
                          ? 'Required'
                          : 'Optional'}
                    </span>
                    <ChevronDown size={14} className="order-modal-acc-chevron" />
                  </span>
                </button>

                {openAccordion === 'notes' && (
                  <div className="order-modal-acc-panel">
                    <div className="order-modal-field-group">
                      <div className="order-modal-textarea-head">
                        <label htmlFor="order-return-notes" className="order-modal-section-title">
                          {isOtherReason
                            ? 'Describe Issue (Required) *'
                            : 'Additional Details (Optional)'}
                        </label>
                        <span className="order-modal-char-count">
                          {combinedReturnReason.length}/500
                        </span>
                      </div>
                      <textarea
                        id="order-return-notes"
                        rows={3}
                        maxLength={440}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        required={isOtherReason}
                        placeholder={
                          isOtherReason
                            ? 'Please explain what happened with this item...'
                            : 'Add helpful context (e.g., damaged corner, missing cable)...'
                        }
                        className="order-modal-textarea"
                      />
                    </div>

                    <div className="order-modal-flow-card">
                      <div className="order-modal-steps-strip">
                        <div className="order-modal-step-pill">
                          <Clock size={12} /> 1. Request Review
                        </div>
                        <div className="order-modal-step-pill">
                          <Truck size={12} /> 2. Pickup &amp; Check
                        </div>
                        <div className="order-modal-step-pill">
                          <Wallet size={12} /> 3. Wallet Credit
                        </div>
                      </div>

                      <p className="order-modal-policy-note">
                        Keep the product, accessories, and original packaging ready for doorstep pickup.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {targetItems.length > 0 && (
                <div className="order-modal-items-box">
                  <div className="order-modal-section-title">
                    {targetItems.length === 1
                      ? 'Selected Product'
                      : `Products Included (${targetItems.length})`}
                  </div>
                  {renderTargetItemsList()}
                </div>
              )}

              <div className="order-modal-field-group">
                <p className="order-modal-cancel-note">
                  Item stock will be restored immediately and eligible paid amounts will be refunded.
                </p>
                <label htmlFor="order-cancel-notes" className="order-modal-section-title">
                  Cancellation Reason (Optional)
                </label>
                <textarea
                  id="order-cancel-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional reason for cancellation..."
                  className="order-modal-textarea"
                />
              </div>
            </>
          )}
        </div>

        <div className={`order-modal-footer ${isReturnModal ? 'is-return' : ''}`}>
          {isReturnModal && refundEstimate > 0 && (
            <div className="order-modal-footer-estimate">
              <span>Wallet Refund Est.</span>
              <strong>{formatINR(refundEstimate)}</strong>
            </div>
          )}

          <div className="order-modal-footer-actions">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="btn-account-outline"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`btn-account-primary ${
                isReturnModal ? 'order-modal-submit-return' : 'order-modal-submit-cancel'
              }`}
            >
              {submitting ? (
                <TimelessLoader inline size="xs" tone="light" label="Submitting..." />
              ) : isReturnModal ? (
                <>
                  <RotateCcw size={14} />
                  <span>Submit Return Request</span>
                </>
              ) : (
                <span>Confirm Cancellation</span>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
