// Admin OrderDetailsPage: Monolith Vertical Spine (#4) workspace for order fulfillment

import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Minus,
  Package,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import {
  buildOrderTimelineModel,
  normalizeOrderStatus,
} from '@/pages/user/account/components/orderTimelineVariants';
import { formatDateTime, formatINR, getOrderStatusBadgeStyle } from '@/utils/formatters';
import AdminOrderCancelModal from './AdminOrderCancelModal';
import AdminOrderItemRow from './AdminOrderItemRow';
import AdminOrderPriceSummary from './AdminOrderPriceSummary';
import AdminConfirmDeliveryModal from './AdminConfirmDeliveryModal';
import TimelessLoader from '@/components/common/TimelessLoader';
import useAdminBreadcrumb from '@/components/admin/layout/useAdminBreadcrumb';
import OrderMetaTrio from './OrderMetaTrio';
import { getActiveItemKeys, getItemKey } from './orderDetailsHelpers';
import {
  isForwardStatusTransition,
  NEXT_STATUS_MAP,
  renderStepIcon,
  STEP_KEY_TO_STATUS,
} from './orderStatusSpineHelpers';
import '@/styles/adminList.css';
import '@/styles/adminConfirmModal.css';
import '@/styles/pages/admin/orders/OrdersPage.css';

export default function OrderDetailsPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [selectedItemIds, setSelectedItemIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeliveryStep, setConfirmDeliveryStep] = useState(false);
  const [cancelModal, setCancelModal] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get(`/admin/orders/${id}`);
      setOrder(data.order);
      setSelectedItemIds(getActiveItemKeys(data.order));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load order details');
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

  useAdminBreadcrumb(order?.orderNumber);

  useEffect(() => {
    if (!confirmDeliveryStep) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        setConfirmDeliveryStep(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [confirmDeliveryStep, saving]);

  const applyOrderStatusUpdate = async (nextStatus) => {
    if (!order || saving) return;

    try {
      setSaving(true);
      const { data } = await axiosInstance.patch(`/admin/orders/${id}/status`, {
        status: nextStatus,
        scope: 'order',
      });
      setOrder(data.order);
      setSelectedItemIds((prev) => {
        const activeKeys = getActiveItemKeys(data.order);
        const preserved = prev.filter((key) => activeKeys.includes(key));
        return preserved.length > 0 ? preserved : activeKeys;
      });
      setConfirmDeliveryStep(false);
      toast.success(data.message || `Order status updated to ${nextStatus}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update status');
    } finally {
      setSaving(false);
    }
  };

  const applyItemStatusUpdate = async (nextStatus, targetIds = selectedItemIds) => {
    if (!order || saving) return;

    const cleanIds = Array.isArray(targetIds) ? targetIds.filter(Boolean) : [];
    if (cleanIds.length === 0) {
      toast.error('Select at least one active product first');
      return;
    }

    try {
      setSaving(true);
      const { data } = await axiosInstance.patch(`/admin/orders/${id}/status`, {
        status: nextStatus,
        itemIds: cleanIds,
        scope: 'items',
      });
      setOrder(data.order);
      setSelectedItemIds((prev) => {
        const activeKeys = getActiveItemKeys(data.order);
        return prev.filter((key) => activeKeys.includes(key));
      });
      const label =
        cleanIds.length === 1
          ? data.order?.items?.find((entry) => getItemKey(entry) === cleanIds[0])?.name ||
            'Product'
          : `${cleanIds.length} selected products`;
      toast.success(`${label} status updated to ${nextStatus}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update product status');
    } finally {
      setSaving(false);
    }
  };

  const applyReturnAction = async (action) => {
    if (!order || saving) return;

    try {
      setSaving(true);
      const { data } = await axiosInstance.patch(`/admin/returns/${id}`, {
        action,
      });
      if (data?.order) setOrder(data.order);
      toast.success(data?.message || 'Return updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update return');
    } finally {
      setSaving(false);
    }
  };

  const applyCancelAction = async (reason = '') => {
    if (!order || !cancelModal || saving) return;

    try {
      setSaving(true);
      let data;
      if (cancelModal.mode === 'item' && cancelModal.item) {
        const itemKey = cancelModal.item._id || cancelModal.item.product;
        const res = await axiosInstance.patch(
          `/admin/orders/${id}/items/${itemKey}/cancel`,
          { reason }
        );
        data = res.data;
      } else {
        const scopedIds =
          cancelModal.mode === 'selected' && Array.isArray(cancelModal.itemIds)
            ? cancelModal.itemIds
            : undefined;
        const res = await axiosInstance.patch(`/admin/orders/${id}/cancel`, {
          reason,
          ...(scopedIds ? { itemIds: scopedIds } : {}),
        });
        data = res.data;
      }
      if (data?.order) {
        setOrder(data.order);
        setSelectedItemIds((prev) => {
          const activeKeys = getActiveItemKeys(data.order);
          const preserved = prev.filter((key) => activeKeys.includes(key));
          return preserved.length > 0 ? preserved : activeKeys;
        });
      }
      toast.success(data?.message || 'Order updated');
      setCancelModal(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not cancel');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="categories-page">
        <TimelessLoader section label="Loading order details..." />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="categories-page">
        <div className="categories-toolbar">
          <div>
            <h2 style={{ fontSize: '16px', margin: 0 }}>Order not found</h2>
          </div>
          <Link to="/admin/orders" className="btn-reset-filters">
            <ArrowLeft size={14} /> Back to Orders
          </Link>
        </div>
      </div>
    );
  }

  const isFinalized = ['Delivered', 'Cancelled', 'Returned'].includes(order.status);
  const badgeStyle = getOrderStatusBadgeStyle(order.status);
  const hasReturnFlow =
    order.status === 'Returned' ||
    (order.returnStatus && order.returnStatus !== 'None') ||
    (order.items || []).some((item) =>
      ['Return Requested', 'Return Approved', 'Return Rejected', 'Returned'].includes(item.status)
    );
  const hasReturnRequested =
    order.returnStatus === 'Requested' ||
    (order.items || []).some((item) => item.status === 'Return Requested');
  const hasReturnApproved =
    order.returnStatus === 'Approved' ||
    (order.items || []).some((item) => item.status === 'Return Approved');
  const normalizedStatus = normalizeOrderStatus(order.status);
  const nextStepStatus = !isFinalized ? NEXT_STATUS_MAP[normalizedStatus] : null;
  const timelineModel = buildOrderTimelineModel(order, { status: 'Active' });

  const activeItems = (order.items || []).filter(
    (entry) => String(entry?.status || 'Active').toLowerCase() !== 'cancelled'
  );
  const selectedActiveItems = activeItems.filter((entry) =>
    selectedItemIds.includes(getItemKey(entry))
  );
  const allActiveSelected =
    activeItems.length > 0 && selectedActiveItems.length === activeItems.length;
  const isPartialSelection =
    selectedActiveItems.length > 0 && selectedActiveItems.length < activeItems.length;
  const hasSelection = selectedActiveItems.length > 0;

  const toggleSelectAll = () => {
    if (allActiveSelected) {
      setSelectedItemIds([]);
    } else {
      setSelectedItemIds(activeItems.map(getItemKey).filter(Boolean));
    }
  };

  const toggleSelectItem = (itemKey) => {
    setSelectedItemIds((prev) =>
      prev.includes(itemKey) ? prev.filter((k) => k !== itemKey) : [...prev, itemKey]
    );
  };

  const getStepActionTitle = (step) => {
    if (isFinalized) return '';
    const targetStatus = STEP_KEY_TO_STATUS[step.key];
    if (!isForwardStatusTransition(normalizedStatus, targetStatus)) return '';
    return `Set order status to ${targetStatus}`;
  };

  const handleTimelineNodeClick = (step) => {
    if (isFinalized || saving) return;
    const targetStatus = STEP_KEY_TO_STATUS[step.key];
    if (!isForwardStatusTransition(normalizedStatus, targetStatus)) return;

    if (targetStatus === 'Delivered') {
      setConfirmDeliveryStep(true);
      return;
    }

    setConfirmDeliveryStep(false);
    applyOrderStatusUpdate(targetStatus);
  };

  const addr = order.shippingAddress || {};

  const totalUnits = (order.items || []).reduce(
    (sum, item) => sum + (item.status === 'Cancelled' ? 0 : Number(item.quantity) || 0),
    0
  );
  const totalItemsCount = (order.items || []).length;
  const cancelledItemsCount = Math.max(0, totalItemsCount - activeItems.length);

  return (
    <div className="categories-page admin-order-detail-page">
      {/* Page Header */}
      <div className="categories-header-row">
        <div>
          <h1>Order {order.orderNumber}</h1>
          <p>Placed on {formatDateTime(order.createdAt)}</p>
        </div>

        <Link to="/admin/orders" className="btn-reset-filters">
          <ArrowLeft size={14} /> Back to Orders
        </Link>
      </div>

      {/* Monolith Vertical Spine (#4) Workspace */}
      <div className={`aos-root aos-l--vertical-spine tone-${timelineModel.tone}`}>
        <div className="aos-spine-grid">
          {/* Left Column: Vertical Fulfillment Spine + Controls */}
          <div className="aos-panel aos-spine-col">
            <div className="aos-title-row" style={{ justifyContent: 'space-between' }}>
              <h3 style={{ fontSize: '16px' }}>Order Status</h3>
              <span className="aos-status-pill" style={badgeStyle}>
                {order.status}
              </span>
            </div>
            <p className="aos-subtitle" style={{ marginTop: '-6px' }}>
              {order.orderNumber} â€¢ {timelineModel.headline}
            </p>

            <div className="aos-vspine-list">
              {timelineModel.steps.map((step, idx) => {
                const isLast = idx === timelineModel.steps.length - 1;
                const target = STEP_KEY_TO_STATUS[step.key];
                const clickable =
                  !isFinalized && isForwardStatusTransition(normalizedStatus, target);
                const title = getStepActionTitle(step);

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
                        disabled={!clickable || saving}
                        onClick={() => handleTimelineNodeClick(step)}
                        className={`aos-vspine-dot ${clickable ? 'is-clickable' : ''}`}
                        title={title || step.label}
                      >
                        {renderStepIcon(step, 12)}
                      </button>
                      {!isLast && <span className="aos-vspine-line" />}
                    </div>

                    <button
                      type="button"
                      disabled={!clickable || saving}
                      onClick={() => handleTimelineNodeClick(step)}
                      className={`aos-vspine-copy ${clickable ? 'is-clickable' : ''}`}
                      title={title || step.label}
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

            {nextStepStatus && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  if (nextStepStatus === 'Delivered') {
                    setConfirmDeliveryStep(true);
                  } else {
                    applyOrderStatusUpdate(nextStepStatus);
                  }
                }}
                className="aos-next-btn"
                style={{ justifyContent: 'center' }}
              >
                <span>{saving ? 'Updating...' : `Mark Order as ${nextStepStatus}`}</span>
                <ArrowRight size={13} />
              </button>
            )}

            {!isFinalized && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setCancelModal({ mode: 'order', item: null })}
                className="aos-cancel-order-btn"
              >
                <XCircle size={14} /> Cancel Entire Order
              </button>
            )}

            {isFinalized && (
              <span style={{ fontSize: '11.5px', color: '#6b7280', fontWeight: 600 }}>
                Status finalized ({order.status})
              </span>
            )}
          </div>

          {/* Right Column: Reason Banner, Customer & Shipping Cards, Items & Summary */}
          <div className="aos-spine-right">
            {(order.cancellationReason || order.returnReason || hasReturnFlow) && (
              <div
                className="aos-panel"
                style={{
                  backgroundColor: hasReturnFlow || order.status === 'Returned' ? '#ffffff' : '#fef2f2',
                  borderColor: hasReturnFlow || order.status === 'Returned' ? '#e5e7eb' : '#fecaca',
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
                    {hasReturnFlow || order.status === 'Returned'
                      ? `Return (${order.returnStatus && order.returnStatus !== 'None' ? order.returnStatus : 'Completed'}):`
                      : 'Cancellation Reason:'}
                  </strong>
                  <span style={{ fontSize: '12.5px', color: '#374151' }}>
                    {order.returnReason || order.cancellationReason || 'Return submitted by customer'}
                  </span>
                  {order.refundCredited && order.refundAmount > 0 && (
                    <span
                      className="aos-status-pill"
                      style={{ backgroundColor: '#ecfdf5', color: '#059669', fontSize: '10.5px' }}
                    >
                      {formatINR(order.refundAmount)} Credited to Wallet
                    </span>
                  )}
                </div>

                {(hasReturnRequested || hasReturnApproved) && (
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {hasReturnRequested && (
                      <>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => applyReturnAction('approve')}
                          className="admin-return-btn is-approve"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => applyReturnAction('reject')}
                          className="admin-return-btn is-reject"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => applyReturnAction('complete')}
                      className="admin-return-btn is-complete"
                    >
                      Complete &amp; Refund
                    </button>
                    <Link
                      to={`/admin/returns/${order._id}`}
                      className="btn-reset-filters"
                      style={{ height: '30px', padding: '0 10px', fontSize: '11.5px' }}
                    >
                      Return Details
                    </Link>
                  </div>
                )}
              </div>
            )}

            {/* Top Trio: Customer, Shipping & Payment */}
            <OrderMetaTrio order={order} addr={addr} />

            {/* Order Items */}
            <div className="aos-panel aos-panel--balanced">
              <div className="aos-items-wrap">
                <div className="aos-items-header">
                  <div className="aos-items-title-group">
                    <span className="aos-items-icon-tile">
                      <Package size={13} />
                    </span>
                    <strong className="aos-items-title-text">Order Items</strong>
                    <div className="aos-items-telemetry-pills">
                      <span className="aos-items-pill is-neutral">
                        {totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'}
                      </span>
                      <span className="aos-items-pill is-orange">
                        {totalUnits} active {totalUnits === 1 ? 'unit' : 'units'}
                      </span>
                      {cancelledItemsCount > 0 && (
                        <span className="aos-items-pill is-danger">
                          {cancelledItemsCount} cancelled
                        </span>
                      )}
                    </div>
                  </div>

                  {!isFinalized && activeItems.length > 0 && (
                    <label
                      className={`aos-select-all-pill ${hasSelection ? 'is-active' : ''}`}
                      title="Select or unselect all active items"
                    >
                      <span className="aos-select-all-copy">
                        <span className="aos-select-all-text">Select All</span>
                        <span className="aos-select-all-count">
                          {selectedActiveItems.length}/{activeItems.length}
                        </span>
                      </span>
                      <span className="aos-select-all-check-wrap">
                        <input
                          type="checkbox"
                          className="aos-check-native"
                          checked={allActiveSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = isPartialSelection;
                          }}
                          onChange={toggleSelectAll}
                          aria-label="Select all active items"
                        />
                        <span
                          className={`aos-check-box ${
                            allActiveSelected
                              ? 'is-checked'
                              : isPartialSelection
                              ? 'is-indeterminate'
                              : ''
                          }`}
                          aria-hidden="true"
                        >
                          {allActiveSelected ? (
                            <Check size={12} strokeWidth={3} />
                          ) : isPartialSelection ? (
                            <Minus size={12} strokeWidth={3} />
                          ) : null}
                        </span>
                      </span>
                    </label>
                  )}
                </div>
                <div className="aos-items-list">
                  {(order.items || []).map((item, idx) => (
                    <AdminOrderItemRow
                      key={item._id || `${item.product}-${idx}`}
                      order={order}
                      item={item}
                      normalizedStatus={normalizedStatus}
                      isFinalized={isFinalized}
                      isPartialSelection={isPartialSelection}
                      selectedItemIds={selectedItemIds}
                      saving={saving}
                      onToggleSelectItem={toggleSelectItem}
                      onApplyItemStatusUpdate={applyItemStatusUpdate}
                      onRequestCancelItem={(target) => setCancelModal({ mode: 'item', item: target })}
                    />
                  ))}
                </div>
              </div>
            </div>

            <AdminOrderPriceSummary order={order} />
          </div>
        </div>
      </div>

      {confirmDeliveryStep && !isFinalized && (
        <AdminConfirmDeliveryModal
          order={order}
          saving={saving}
          onCancel={() => setConfirmDeliveryStep(false)}
          onConfirm={() => applyOrderStatusUpdate('Delivered')}
        />
      )}
      {/* Admin Cancel Order / Item Dialog */}
      {cancelModal && !isFinalized && (
        <AdminOrderCancelModal
          order={order}
          mode={cancelModal.mode}
          item={cancelModal.item}
          selectedItems={cancelModal.selectedItems}
          saving={saving}
          onClose={() => setCancelModal(null)}
          onConfirm={applyCancelAction}
        />
      )}
    </div>
  );
}
