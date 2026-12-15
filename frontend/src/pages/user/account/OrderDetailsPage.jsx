// OrderDetailsPage: inspect order details, cancel order/items, return delivered order, download PDF invoice

import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  MapPin,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import './accountShared.css';

const CANCELLABLE_STATUSES = new Set(['Pending', 'Placed', 'Confirmed']);

const getStatusBadgeStyle = (status) => {
  switch (status) {
    case 'Delivered':
      return { backgroundColor: '#ecfdf5', color: '#059669' };
    case 'Shipped':
    case 'Out for Delivery':
      return { backgroundColor: '#eff6ff', color: '#2563eb' };
    case 'Cancelled':
      return { backgroundColor: '#fef2f2', color: '#dc2626' };
    case 'Returned':
      return { backgroundColor: '#f5f3ff', color: '#7c3aed' };
    default:
      return { backgroundColor: '#fff7ed', color: '#ea580c' };
  }
};

export default function OrderDetailsPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  // Modal state: { type: 'order' | 'item' | 'return', item?: object }
  const [actionModal, setActionModal] = useState(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get(`/user/orders/${id}`);
      setOrder(data.order);
    } catch (err) {
      if (!err?.isBlockedLogout) {
        toast.error(err.response?.data?.message || 'Failed to load order details');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleDownloadInvoice = async () => {
    if (!order || downloading) return;
    try {
      setDownloading(true);
      const response = await axiosInstance.get(`/user/orders/${order._id}/invoice`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Mobifys-Invoice-${order.orderNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to download PDF invoice');
    } finally {
      setDownloading(false);
    }
  };

  const openModal = (type, item = null) => {
    setReason('');
    setActionModal({ type, item });
  };

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    if (!actionModal || submitting) return;

    if (actionModal.type === 'return' && !reason.trim()) {
      toast.error('Please enter a reason for returning this order');
      return;
    }

    try {
      setSubmitting(true);
      let data;
      if (actionModal.type === 'order') {
        const res = await axiosInstance.patch(`/user/orders/${id}/cancel`, {
          reason: reason.trim(),
        });
        data = res.data;
      } else if (actionModal.type === 'item') {
        const itemKey = actionModal.item._id || actionModal.item.product;
        const res = await axiosInstance.patch(
          `/user/orders/${id}/items/${itemKey}/cancel`,
          { reason: reason.trim() }
        );
        data = res.data;
      } else if (actionModal.type === 'return') {
        const res = await axiosInstance.patch(`/user/orders/${id}/return`, {
          reason: reason.trim(),
        });
        data = res.data;
      }

      if (data?.order) setOrder(data.order);
      toast.success(data?.message || 'Order updated successfully');
      setActionModal(null);
      setReason('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="account-page">
        <div className="account-coming-soon-card">
          <p style={{ margin: 0 }}>Loading order details...</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="account-page">
        <div className="account-coming-soon-card">
          <h2>Order not found</h2>
          <Link to="/profile/orders" className="btn-account-primary">
            Back to My Orders
          </Link>
        </div>
      </div>
    );
  }

  const canCancel = CANCELLABLE_STATUSES.has(order.status);
  const canReturn = order.status === 'Delivered';
  const badgeStyle = getStatusBadgeStyle(order.status);

  return (
    <div className="account-page">
      <div className="account-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1>Order {order.orderNumber}</h1>
            <span
              style={{
                ...badgeStyle,
                fontSize: '11.5px',
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: '999px',
              }}
            >
              {order.status}
            </span>
          </div>
          <p>
            Placed on{' '}
            {new Date(order.createdAt).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}{' '}
            • {order.paymentMethod || 'COD'} ({order.paymentStatus || 'Pending'})
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Link to="/profile/orders" className="btn-account-outline">
            <ArrowLeft size={14} /> My Orders
          </Link>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadInvoice}
            className="btn-account-primary"
          >
            <Download size={14} />
            {downloading ? 'Downloading...' : 'Download Invoice (PDF)'}
          </button>
        </div>
      </div>

      {/* Cancellation or Return Notice */}
      {(order.cancellationReason || order.returnReason) && (
        <div
          className="account-card"
          style={{
            padding: '12px 16px',
            backgroundColor: order.status === 'Returned' ? '#f5f3ff' : '#fef2f2',
            borderColor: order.status === 'Returned' ? '#ddd6fe' : '#fecaca',
            gap: '4px',
          }}
        >
          <strong style={{ fontSize: '12.5px', color: '#111827' }}>
            {order.status === 'Returned' ? 'Return Reason' : 'Cancellation Reason'}
          </strong>
          <span style={{ fontSize: '12.5px', color: '#4b5563' }}>
            {order.returnReason || order.cancellationReason}
          </span>
        </div>
      )}

      {/* Items List */}
      <div className="account-card" style={{ gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <h2>Ordered Items ({order.items?.length || 0})</h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            {canCancel && (
              <button
                type="button"
                onClick={() => openModal('order')}
                className="btn-account-outline"
                style={{ color: '#dc2626', borderColor: '#fecaca', fontSize: '12px', padding: '7px 12px' }}
              >
                <XCircle size={14} /> Cancel Order
              </button>
            )}
            {canReturn && (
              <button
                type="button"
                onClick={() => openModal('return')}
                className="btn-account-outline"
                style={{ color: '#7c3aed', borderColor: '#ddd6fe', fontSize: '12px', padding: '7px 12px' }}
              >
                <RotateCcw size={14} /> Return Order
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gap: '10px' }}>
          {(order.items || []).map((item, idx) => {
            const isItemCancelled = item.status === 'Cancelled';
            return (
              <div
                key={item._id || `${item.product}-${idx}`}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '12px',
                  borderRadius: '12px',
                  border: '1px solid #f3f4f6',
                  backgroundColor: isItemCancelled ? '#fafafa' : '#ffffff',
                  opacity: isItemCancelled ? 0.72 : 1,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1 1 260px' }}>
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.name}
                      style={{
                        width: '56px',
                        height: '56px',
                        objectFit: 'contain',
                        borderRadius: '8px',
                        border: '1px solid #f3f4f6',
                        padding: '4px',
                      }}
                    />
                  )}
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#111827' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>
                      Qty: {item.quantity} × ₹{Number(item.salePrice || 0).toLocaleString('en-IN')}
                      {item.selectedColor && ` • ${item.selectedColor}`}
                      {item.selectedTier && ` • ${item.selectedTier}`}
                    </div>
                    {isItemCancelled && (
                      <div style={{ fontSize: '11px', color: '#dc2626', fontWeight: 600, marginTop: '3px' }}>
                        Cancelled{item.cancellationReason ? `: ${item.cancellationReason}` : ''}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <strong style={{ fontSize: '13.5px', color: '#111827' }}>
                    {isItemCancelled
                      ? 'Cancelled'
                      : `₹${Number(item.lineTotal || 0).toLocaleString('en-IN')}`}
                  </strong>

                  {canCancel && !isItemCancelled && (
                    <button
                      type="button"
                      onClick={() => openModal('item', item)}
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
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Delivery Address & Price Breakdown */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
        <div className="account-card" style={{ gap: '10px' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MapPin size={16} color="#ff5722" /> Delivery Address
          </h2>
          <div style={{ fontSize: '13px', color: '#374151', lineHeight: 1.6 }}>
            <div style={{ fontWeight: 700 }}>
              {order.shippingAddress?.recipientName || order.shippingAddress?.label || 'Customer'}
            </div>
            <div>
              {[order.shippingAddress?.address, order.shippingAddress?.street]
                .filter(Boolean)
                .join(', ')}
            </div>
            <div>
              {[
                order.shippingAddress?.city,
                order.shippingAddress?.state,
                order.shippingAddress?.pin,
              ]
                .filter(Boolean)
                .join(', ')}
            </div>
            {order.shippingAddress?.phone && (
              <div style={{ color: '#6b7280', marginTop: '4px' }}>
                Phone: {order.shippingAddress.phone}
              </div>
            )}
          </div>
        </div>

        <div className="account-card" style={{ gap: '10px' }}>
          <h2>Price Summary</h2>
          <div style={{ display: 'grid', gap: '8px', fontSize: '13px', color: '#4b5563' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Subtotal (MRP)</span>
              <span>₹{Number(order.subtotalMrp || 0).toLocaleString('en-IN')}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Catalog Discount</span>
              <span style={{ color: '#059669', fontWeight: 600 }}>
                −₹{Number(order.totalDiscount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            {(order.couponDiscount || 0) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Coupon ({order.coupon?.code})</span>
                <span style={{ color: '#059669', fontWeight: 600 }}>
                  −₹{Number(order.couponDiscount).toLocaleString('en-IN')}
                </span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Taxes (GST)</span>
              <span>
                {(order.taxAmount || 0) > 0
                  ? `₹${Number(order.taxAmount).toLocaleString('en-IN')}`
                  : 'Included'}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Shipping</span>
              <span style={{ color: '#059669', fontWeight: 600 }}>
                {(order.shippingFee || 0) > 0
                  ? `₹${Number(order.shippingFee).toLocaleString('en-IN')}`
                  : 'FREE'}
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: '8px',
                borderTop: '1px solid #e5e7eb',
                fontSize: '15px',
                fontWeight: 700,
                color: '#111827',
              }}
            >
              <span>Total Amount</span>
              <span>₹{Number(order.finalTotal || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Cancel / Return Modal */}
      {actionModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(17, 24, 39, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 1000,
          }}
        >
          <form
            onSubmit={handleActionSubmit}
            style={{
              width: '100%',
              maxWidth: '440px',
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              padding: '22px',
              display: 'grid',
              gap: '14px',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#111827' }}>
              {actionModal.type === 'return'
                ? 'Return Delivered Order'
                : actionModal.type === 'item'
                  ? `Cancel Item: ${actionModal.item?.name}`
                  : 'Cancel Entire Order'}
            </h3>
            <p style={{ margin: 0, fontSize: '12.5px', color: '#6b7280' }}>
              {actionModal.type === 'return'
                ? 'Please describe why you are returning this order (mandatory).'
                : 'Stock will be restored immediately. You may provide an optional reason below.'}
            </p>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required={actionModal.type === 'return'}
              placeholder={
                actionModal.type === 'return'
                  ? 'Enter reason for return (required)...'
                  : 'Optional reason for cancellation...'
              }
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid #d1d5db',
                fontSize: '13px',
                resize: 'vertical',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setActionModal(null)}
                className="btn-account-outline"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn-account-primary"
                style={
                  actionModal.type === 'return'
                    ? { backgroundColor: '#7c3aed' }
                    : { backgroundColor: '#dc2626' }
                }
              >
                {submitting
                  ? 'Processing...'
                  : actionModal.type === 'return'
                    ? 'Submit Return'
                    : 'Confirm Cancellation'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}