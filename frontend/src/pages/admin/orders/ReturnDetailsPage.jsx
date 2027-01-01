// Admin ReturnDetailsPage: Monolith Vertical Spine workspace matching OrderDetailsPage UI

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Package,
  PackageCheck,
  Phone,
  Receipt,
  RotateCcw,
  User,
  Wallet,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import useAdminBreadcrumb from '@/components/admin/layout/useAdminBreadcrumb';
import { formatDateTime, formatINR, getOrderStatusBadgeStyle } from '@/utils/formatters';
import {
  RETURN_STATUS_LABEL,
  buildReturnTimelineSteps,
  estimateRefundForItems,
  formatPaymentMethodLabel,
  getEffectiveReturnStatus,
} from './returnHelpers';
import '@/styles/adminList.css';
import '@/styles/adminConfirmModal.css';
import '@/styles/pages/admin/orders/OrdersPage.css';

const RETURN_STATUS_TONE = {
  Requested: 'pending',
  Approved: 'transit',
  Completed: 'delivered',
  Rejected: 'cancelled',
  None: 'pending',
};

const renderStepIcon = (step, size = 12) => {
  if (step.state === 'cancelled') return <XCircle size={size} />;
  if (step.state === 'returned') return <RotateCcw size={size} />;
  if (step.state === 'done') return <Check size={size} strokeWidth={2.7} />;
  if (step.key === 'approved') return <PackageCheck size={size} />;
  return <Clock size={size} />;
};

export default function ReturnDetailsPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionModal, setActionModal] = useState(null);
  const [adminNote, setAdminNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useAdminBreadcrumb(order?.orderNumber);

  const fetchOrder = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get(`/admin/orders/${id}`);
      setOrder(data.order);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load return details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOrder();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchOrder]);

  useEffect(() => {
    if (!actionModal) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) {
        setActionModal(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [actionModal, submitting]);

  const effectiveStatus = useMemo(() => getEffectiveReturnStatus(order), [order]);

  const actionableRequestedItems = useMemo(
    () => (order?.items || []).filter((item) => item.status === 'Return Requested'),
    [order]
  );

  const actionableApprovedOrRequestedItems = useMemo(
    () =>
      (order?.items || []).filter((item) =>
        ['Return Requested', 'Return Approved'].includes(item.status)
      ),
    [order]
  );

  const estimatedPendingRefund = useMemo(
    () => estimateRefundForItems(order, actionableApprovedOrRequestedItems),
    [order, actionableApprovedOrRequestedItems]
  );

  const modalEstimatedRefund = useMemo(() => {
    if (!actionModal || actionModal.action !== 'complete' || !order) return 0;
    const targetList = actionModal.item ? [actionModal.item] : actionableApprovedOrRequestedItems;
    return estimateRefundForItems(order, targetList);
  }, [actionModal, order, actionableApprovedOrRequestedItems]);

  const openActionModal = (action, item = null) => {
    setAdminNote('');
    setActionModal({ action, item });
  };

  const handleConfirmAction = async (e) => {
    e.preventDefault();
    if (!actionModal || !order || submitting) return;

    if (actionModal.action === 'reject' && adminNote.trim().length < 3) {
      toast.error('Please enter a reason for declining this return');
      return;
    }

    try {
      setSubmitting(true);
      const { data } = await axiosInstance.patch(`/admin/returns/${order._id}`, {
        action: actionModal.action,
        adminNote: adminNote.trim(),
        itemId: actionModal.item?._id || undefined,
      });
      if (data?.order) setOrder(data.order);
      setActionModal(null);
      toast.success(data?.message || 'Return request updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update return request');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="categories-page">
        <TimelessLoader section label="Loading return details..." />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="categories-page">
        <div className="categories-toolbar">
          <div>
            <h2 style={{ fontSize: '16px', margin: 0 }}>Return request not found</h2>
          </div>
          <Link to="/admin/returns" className="btn-reset-filters">
            <ArrowLeft size={14} /> Back to Returns
          </Link>
        </div>
      </div>
    );
  }

  const badgeStyle = getOrderStatusBadgeStyle(effectiveStatus);
  const tone = RETURN_STATUS_TONE[effectiveStatus] || 'pending';
  const timelineSteps = buildReturnTimelineSteps(order, effectiveStatus, formatDateTime);
  const addr = order.shippingAddress || {};
  const hasRequested = actionableRequestedItems.length > 0;
  const hasActionable = actionableApprovedOrRequestedItems.length > 0;

  const totalUnits = (order.items || []).reduce(
    (sum, item) => sum + (item.status === 'Cancelled' ? 0 : Number(item.quantity) || 0),
    0
  );

  const spineHeadline =
    effectiveStatus === 'Completed'
      ? 'Return completed and inventory reconciled'
      : effectiveStatus === 'Approved'
        ? 'Pickup approved, awaiting completion'
        : effectiveStatus === 'Rejected'
          ? 'Return request declined'
          : 'Awaiting admin return review';

  return (
    <div className="categories-page admin-order-detail-page">
      {/* Page Header (matches OrderDetailsPage) */}
      <div className="categories-header-row">
        <div>
          <h1>Return {order.orderNumber}</h1>
          <p>
            Requested on {formatDateTime(order.returnRequestedAt || order.updatedAt)} â€¢ Order
            placed {formatDateTime(order.createdAt)}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <Link to={`/admin/orders/${order._id}`} className="btn-reset-filters">
            <ExternalLink size={13} /> View Order
          </Link>
          <Link to="/admin/returns" className="btn-reset-filters">
            <ArrowLeft size={14} /> Back to Returns
          </Link>
        </div>
      </div>

      {/* Monolith Vertical Spine Workspace (identical structure to OrderDetailsPage) */}
      <div className={`aos-root aos-l--vertical-spine tone-${tone}`}>
        <div className="aos-spine-grid">
          {/* Left Column: Vertical Return Spine + Primary Action */}
          <div className="aos-panel aos-spine-col">
            <div className="aos-title-row" style={{ justifyContent: 'space-between' }}>
              <h3 style={{ fontSize: '16px' }}>Return Status</h3>
              <span className="aos-status-pill" style={badgeStyle}>
                {RETURN_STATUS_LABEL[effectiveStatus] || effectiveStatus}
              </span>
            </div>
            <p className="aos-subtitle" style={{ marginTop: '-6px' }}>
              {order.orderNumber} â€¢ {spineHeadline}
            </p>

            <div className="aos-vspine-list">
              {timelineSteps.map((step, idx) => {
                const isLast = idx === timelineSteps.length - 1;
                const clickable =
                  !submitting &&
                  ((step.key === 'approved' && hasRequested) ||
                    (step.key === 'completed' && hasActionable));
                const nextAction =
                  step.key === 'approved' ? 'approve' : step.key === 'completed' ? 'complete' : null;

                return (
                  <div
                    key={step.key}
                    className={`aos-vspine-item state-${step.state} step-${step.key} ${
                      clickable ? 'is-clickable' : ''
                    }`}
                  >
                    <div className="aos-vspine-rail">
                      <button
                        type="button"
                        disabled={!clickable}
                        onClick={() => nextAction && openActionModal(nextAction)}
                        className={`aos-vspine-dot ${clickable ? 'is-clickable' : ''}`}
                        title={step.label}
                      >
                        {renderStepIcon(step, 12)}
                      </button>
                      {!isLast && <span className="aos-vspine-line" />}
                    </div>

                    <button
                      type="button"
                      disabled={!clickable}
                      onClick={() => nextAction && openActionModal(nextAction)}
                      className={`aos-vspine-copy ${clickable ? 'is-clickable' : ''}`}
                      title={step.label}
                    >
                      <div className="aos-vspine-head">
                        <strong>{step.label}</strong>
                        <span>{step.timestamp}</span>
                      </div>
                      <small>{step.detail}</small>
                    </button>
                  </div>
                );
              })}
            </div>

            {hasRequested ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => openActionModal('approve')}
                className="aos-next-btn"
                style={{ justifyContent: 'center' }}
              >
                <span>{submitting ? 'Processing...' : 'Approve Pickup'}</span>
                <ArrowRight size={13} />
              </button>
            ) : hasActionable ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => openActionModal('complete')}
                className="aos-next-btn"
                style={{ justifyContent: 'center' }}
              >
                <span>{submitting ? 'Processing...' : 'Complete & Refund'}</span>
                <ArrowRight size={13} />
              </button>
            ) : (
              <span style={{ fontSize: '11.5px', color: '#6b7280', fontWeight: 600 }}>
                Status finalized ({RETURN_STATUS_LABEL[effectiveStatus] || effectiveStatus})
              </span>
            )}
          </div>

          {/* Right Column: Return Reason Banner, Top Meta Trio, Items & Price/Refund Summary */}
          <div className="aos-spine-right">
            {/* Return Reason & Action Banner (matches OrderDetailsPage top banner) */}
            <div
              className="aos-panel"
              style={{
                backgroundColor: '#ffffff',
                borderColor: '#e5e7eb',
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                padding: '12px 16px',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                <strong style={{ fontSize: '12.5px', color: '#111827' }}>
                  Return ({RETURN_STATUS_LABEL[effectiveStatus] || effectiveStatus}):
                </strong>
                <span style={{ fontSize: '12.5px', color: '#374151' }}>
                  {order.returnReason ||
                    (order.items || []).find((i) => i.returnReason)?.returnReason ||
                    'Return submitted by customer'}
                </span>
                {order.returnAdminNote && (
                  <span style={{ fontSize: '12px', color: '#6b7280', fontStyle: 'italic' }}>
                    â€¢ Admin note: {order.returnAdminNote}
                  </span>
                )}
                {order.refundCredited && order.refundAmount > 0 && (
                  <span
                    className="aos-status-pill"
                    style={{ backgroundColor: '#ecfdf5', color: '#059669', fontSize: '10.5px' }}
                  >
                    {formatINR(order.refundAmount)} Credited to Wallet
                  </span>
                )}
              </div>

              {hasActionable && (
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {hasRequested && (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => openActionModal('approve')}
                        className="admin-return-btn is-approve"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => openActionModal('reject')}
                        className="admin-return-btn is-reject"
                      >
                        Decline
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => openActionModal('complete')}
                    className="admin-return-btn is-complete"
                  >
                    Complete &amp; Refund
                  </button>
                </div>
              )}
            </div>

            {/* Top Trio: Customer, Pickup/Shipping & Payment (identical to OrderDetailsPage) */}
            <div className="aos-meta-trio">
              <div className="aos-panel aos-panel--balanced">
                <div className="aos-info-block">
                  <div className="aos-info-title">
                    <User size={14} /> Customer Information
                  </div>
                  <div className="aos-info-rows">
                    <div>
                      <span>Name</span>
                      <strong>
                        {order.user?.name || addr.recipientName || 'Customer'}
                      </strong>
                    </div>
                    <div>
                      <span>Email</span>
                      <strong>{order.user?.email || 'â€”'}</strong>
                    </div>
                    <div>
                      <span>Phone</span>
                      <strong>{order.user?.phone || addr.phone || 'â€”'}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="aos-panel aos-panel--balanced">
                <div className="aos-info-block">
                  <div className="aos-info-title">
                    <MapPin size={14} /> Pickup Address
                  </div>
                  <div className="aos-address-copy">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        flexWrap: 'wrap',
                        marginBottom: '2px',
                      }}
                    >
                      <strong style={{ color: '#111827', fontSize: '12.5px' }}>
                        {addr.recipientName || order.user?.name || addr.label || 'Customer'}
                      </strong>
                      {addr.label && <span className="aos-addr-tag">{addr.label}</span>}
                    </div>
                    <p>{[addr.address, addr.street].filter(Boolean).join(', ') || 'â€”'}</p>
                    <p>{[addr.city, addr.state, addr.pin].filter(Boolean).join(', ') || 'â€”'}</p>
                    <div className="aos-address-phone">
                      <Phone size={11} /> {addr.phone || 'â€”'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="aos-panel aos-panel--balanced">
                <div className="aos-info-block">
                  <div className="aos-info-title">
                    <Wallet size={14} /> Payment Details
                  </div>
                  <div className="aos-info-rows">
                    <div>
                      <span>Method</span>
                      <strong>{formatPaymentMethodLabel(order.paymentMethod)}</strong>
                    </div>
                    <div>
                      <span>Status</span>
                      <span
                        className="aos-status-pill"
                        style={{
                          padding: '2px 9px',
                          fontSize: '10.5px',
                          ...(order.paymentStatus === 'Paid'
                            ? { backgroundColor: '#ecfdf5', color: '#059669' }
                            : order.paymentStatus === 'Failed'
                              ? { backgroundColor: '#fef2f2', color: '#dc2626' }
                              : order.paymentStatus === 'Refunded'
                                ? { backgroundColor: '#eff6ff', color: '#2563eb' }
                                : { backgroundColor: '#fffbeb', color: '#d97706' }),
                        }}
                      >
                        {order.paymentStatus || 'Pending'}
                      </span>
                    </div>
                    <div>
                      <span>Amount</span>
                      <strong>{formatINR(order.finalTotal)}</strong>
                    </div>
                    {order.refundCredited && order.refundAmount > 0 && (
                      <div>
                        <span>Wallet Refund</span>
                        <strong style={{ color: '#059669' }}>
                          {formatINR(order.refundAmount)}
                        </strong>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Order / Return Items (matches OrderDetailsPage items panel + per-item return buttons) */}
            <div className="aos-panel aos-panel--balanced">
              <div className="aos-items-wrap">
                <div className="aos-info-title">
                  <Package size={14} /> Order Items ({order.items?.length || 0} â€¢ {totalUnits}{' '}
                  {totalUnits === 1 ? 'unit' : 'units'})
                </div>
                <div className="aos-items-list">
                  {(order.items || []).map((item, idx) => {
                    const canApproveItem = item.status === 'Return Requested';
                    const canCompleteOrRejectItem = ['Return Requested', 'Return Approved'].includes(
                      item.status
                    );

                    return (
                      <div
                        key={item._id || `${item.product}-${idx}`}
                        className="aos-item-row"
                      >
                        <div className="aos-item-thumb">
                          {item.image ? (
                            <img src={item.image} alt={item.name} loading="lazy" />
                          ) : (
                            <Package size={16} />
                          )}
                        </div>
                        <div className="aos-item-copy">
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              flexWrap: 'wrap',
                            }}
                          >
                            <strong>{item.name}</strong>
                            {item.status && item.status !== 'Active' && (
                              <span
                                className="aos-status-pill"
                                style={{
                                  ...getOrderStatusBadgeStyle(item.status),
                                  padding: '2px 8px',
                                  fontSize: '10px',
                                }}
                              >
                                {item.status}
                              </span>
                            )}
                          </div>
                          <span>
                            {[item.selectedColor, item.selectedTier].filter(Boolean).join(' â€¢ ') ||
                              'Standard'}
                            {item.sku ? ` â€¢ ${item.sku}` : ''}
                          </span>
                          {item.returnReason && (
                            <span style={{ color: '#7c3aed', marginTop: '2px' }}>
                              Return reason: {item.returnReason}
                            </span>
                          )}
                          {item.returnAdminNote && (
                            <span style={{ color: '#6b7280', marginTop: '2px' }}>
                              Admin note: {item.returnAdminNote}
                            </span>
                          )}
                          {item.returnedReview && (
                            <span style={{ color: '#6b7280', marginTop: '2px' }}>
                              Removed customer review:{' '}
                              {'â˜…'.repeat(item.returnedReview.rating || 0)} (
                              {item.returnedReview.rating}/5)
                              {item.returnedReview.comment
                                ? ` â€” "${item.returnedReview.comment}"`
                                : ''}
                            </span>
                          )}
                          {canCompleteOrRejectItem && (
                            <div
                              style={{
                                display: 'flex',
                                gap: '6px',
                                flexWrap: 'wrap',
                                marginTop: '6px',
                              }}
                            >
                              {canApproveItem && (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => openActionModal('approve', item)}
                                  className="admin-return-btn is-approve"
                                  style={{ height: '26px', padding: '0 9px', fontSize: '11px' }}
                                >
                                  Approve
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => openActionModal('reject', item)}
                                className="admin-return-btn is-reject"
                                style={{ height: '26px', padding: '0 9px', fontSize: '11px' }}
                              >
                                Decline
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => openActionModal('complete', item)}
                                className="admin-return-btn is-complete"
                                style={{ height: '26px', padding: '0 9px', fontSize: '11px' }}
                              >
                                Complete &amp; Refund
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="aos-item-qty" aria-label={`Quantity ${item.quantity}`}>
                          <span className="aos-qty-label">QTY</span>
                          <strong className="aos-qty-val">{item.quantity}</strong>
                        </div>
                        <div className="aos-item-total">
                          <strong>
                            {item.status === 'Cancelled' ? 'â‚¹0' : formatINR(item.lineTotal)}
                          </strong>
                          <small>
                            {item.quantity > 1
                              ? `${item.quantity} Ã— ${formatINR(item.salePrice)}`
                              : `${formatINR(item.salePrice)} each`}
                          </small>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Price & Refund Summary (matches OrderDetailsPage) */}
            <div className="aos-panel aos-panel--balanced">
              <div className="aos-info-title" style={{ marginBottom: '2px' }}>
                <Receipt size={14} /> Price &amp; Refund Summary
              </div>
              <div className="aos-summary-block">
                <div className="aos-summary-row">
                  <span>Subtotal (MRP)</span>
                  <span>{formatINR(order.subtotalMrp)}</span>
                </div>
                <div className="aos-summary-row is-green">
                  <span>Catalog Discount</span>
                  <span>âˆ’{formatINR(order.totalDiscount)}</span>
                </div>
                {(order.couponDiscount || 0) > 0 && (
                  <div className="aos-summary-row is-green">
                    <span>Coupon ({order.coupon?.code})</span>
                    <span>âˆ’{formatINR(order.couponDiscount)}</span>
                  </div>
                )}
                <div className="aos-summary-row">
                  <span>Taxes (18% GST) / Shipping</span>
                  <span>
                    {(order.taxAmount || 0) > 0
                      ? formatINR((order.taxAmount || 0) + (order.shippingFee || 0))
                      : (order.shippingFee || 0) > 0
                        ? `Included / ${formatINR(order.shippingFee)}`
                        : 'Included / FREE'}
                  </span>
                </div>
                {(order.refundAmount || 0) > 0 && (
                  <div className="aos-summary-row is-green">
                    <span>Credited to Customer Wallet</span>
                    <span>{formatINR(order.refundAmount)}</span>
                  </div>
                )}
                {hasActionable && order.paymentStatus === 'Paid' && (
                  <div className="aos-summary-row is-green">
                    <span>Estimated Pending Refund</span>
                    <span>{formatINR(estimatedPendingRefund)}</span>
                  </div>
                )}
                <div className="aos-summary-total">
                  <span>Grand Total</span>
                  <strong>{formatINR(order.finalTotal)}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Return Action Confirmation Modal */}
      {actionModal && (
        <div
          className="block-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget && !submitting) {
              setActionModal(null);
            }
          }}
        >
          <form
            onSubmit={handleConfirmAction}
            className="block-modal-card"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: '430px' }}
          >
            <div
              className="block-modal-icon"
              style={
                actionModal.action === 'reject'
                  ? { background: '#fef2f2', borderColor: '#fecaca', color: '#dc2626' }
                  : actionModal.action === 'complete'
                    ? { background: '#f5f3ff', borderColor: '#ddd6fe', color: '#7c3aed' }
                    : { background: '#eff6ff', borderColor: '#bfdbfe', color: '#2563eb' }
              }
            >
              {actionModal.action === 'reject' ? (
                <XCircle size={23} />
              ) : actionModal.action === 'complete' ? (
                <PackageCheck size={23} />
              ) : (
                <CheckCircle2 size={23} />
              )}
            </div>

            <h2>
              {actionModal.action === 'approve'
                ? 'Approve Return Request?'
                : actionModal.action === 'reject'
                  ? 'Decline Return Request?'
                  : 'Complete Return & Refund?'}
            </h2>
            <p>
              {actionModal.item
                ? `Target item: ${actionModal.item.name} (Qty ${actionModal.item.quantity}). `
                : `All eligible return items on ${order.orderNumber}. `}
              {actionModal.action === 'complete' &&
                (order.paymentStatus === 'Paid'
                  ? `Stock will be restored and ${formatINR(modalEstimatedRefund)} will be credited to the customer wallet.`
                  : 'Stock will be restored on completion.')}
            </p>

            <textarea
              rows={3}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              required={actionModal.action === 'reject'}
              placeholder={
                actionModal.action === 'reject'
                  ? 'Reason for declining return (required)...'
                  : 'Optional admin note for this return...'
              }
              style={{
                width: '100%',
                marginTop: '14px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid #d1d5db',
                fontFamily: 'inherit',
                fontSize: '12.5px',
                resize: 'vertical',
              }}
            />

            <div className="block-modal-actions">
              <button
                type="button"
                className="block-modal-cancel"
                onClick={() => setActionModal(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="block-modal-confirm"
                style={
                  actionModal.action === 'reject'
                    ? { background: '#dc2626', borderColor: '#dc2626' }
                    : actionModal.action === 'complete'
                      ? { background: '#7c3aed', borderColor: '#7c3aed' }
                      : { background: '#2563eb', borderColor: '#2563eb' }
                }
                disabled={submitting}
              >
                {submitting
                  ? 'Processing...'
                  : actionModal.action === 'approve'
                    ? 'Approve Return'
                    : actionModal.action === 'reject'
                      ? 'Decline Return'
                      : 'Complete & Refund'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
