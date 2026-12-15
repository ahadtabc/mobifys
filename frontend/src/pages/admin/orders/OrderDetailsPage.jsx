// Admin OrderDetailsPage: view complete order details, customer info, items, and update order status

import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Package, Save, User } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import '@/styles/adminList.css';

const ADMIN_STATUS_OPTIONS = [
  'Pending',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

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
  const [selectedStatus, setSelectedStatus] = useState('Pending');
  const [cancelReason, setCancelReason] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get(`/admin/orders/${id}`);
      setOrder(data.order);
      setSelectedStatus(
        ADMIN_STATUS_OPTIONS.includes(data.order?.status)
          ? data.order.status
          : 'Pending'
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load order details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!order || saving) return;

    try {
      setSaving(true);
      const { data } = await axiosInstance.patch(`/admin/orders/${id}/status`, {
        status: selectedStatus,
        reason: selectedStatus === 'Cancelled' ? cancelReason.trim() : '',
      });
      setOrder(data.order);
      toast.success(data.message || 'Order status updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update status');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="categories-page">
        <div className="categories-toolbar">Loading order details...</div>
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
  const badgeStyle = getStatusBadgeStyle(order.status);

  return (
    <div className="categories-page">
      <div className="categories-header-row">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1>Order {order.orderNumber}</h1>
            <span
              style={{
                ...badgeStyle,
                fontSize: '11.5px',
                fontWeight: 700,
                padding: '4px 11px',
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

        <Link to="/admin/orders" className="btn-reset-filters">
          <ArrowLeft size={14} /> Back to Orders
        </Link>
      </div>

      {/* Status Update Bar */}
      <form onSubmit={handleUpdateStatus} className="categories-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
          <strong style={{ fontSize: '13px', color: '#111827' }}>Update Order Status:</strong>
          <select
            value={selectedStatus}
            disabled={isFinalized || saving}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="categories-select"
          >
            {ADMIN_STATUS_OPTIONS.map((statusOption) => (
              <option key={statusOption} value={statusOption}>
                {statusOption}
              </option>
            ))}
          </select>

          {!isFinalized && selectedStatus === 'Cancelled' && (
            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional cancellation reason..."
              className="categories-search-input"
              style={{ maxWidth: '280px', paddingLeft: '12px' }}
            />
          )}
        </div>

        {isFinalized ? (
          <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: 600 }}>
            Status finalized ({order.status})
          </span>
        ) : (
          <button type="submit" disabled={saving} className="btn-search-submit">
            <Save size={14} style={{ marginRight: '6px' }} />
            {saving ? 'Updating...' : 'Update Status'}
          </button>
        )}
      </form>

      {/* Reason Banner if Cancelled or Returned */}
      {(order.cancellationReason || order.returnReason) && (
        <div
          className="categories-toolbar"
          style={{
            backgroundColor: order.status === 'Returned' ? '#f5f3ff' : '#fef2f2',
            borderColor: order.status === 'Returned' ? '#ddd6fe' : '#fecaca',
            justifyContent: 'flex-start',
            gap: '8px',
          }}
        >
          <strong style={{ fontSize: '12.5px', color: '#111827' }}>
            {order.status === 'Returned' ? 'Customer Return Reason:' : 'Cancellation Reason:'}
          </strong>
          <span style={{ fontSize: '12.5px', color: '#374151' }}>
            {order.returnReason || order.cancellationReason}
          </span>
        </div>
      )}

      {/* Customer & Shipping Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '16px',
        }}
      >
        <div className="categories-table-card" style={{ padding: '18px 20px' }}>
          <h3
            style={{
              margin: '0 0 10px',
              fontSize: '14px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
            }}
          >
            <User size={15} color="#ff5722" /> Customer Information
          </h3>
          <div style={{ fontSize: '12.5px', color: '#374151', lineHeight: 1.7 }}>
            <div>
              <strong>Name:</strong>{' '}
              {order.user?.name || order.shippingAddress?.recipientName || 'Customer'}
            </div>
            <div>
              <strong>Email:</strong> {order.user?.email || '—'}
            </div>
            <div>
              <strong>Phone:</strong>{' '}
              {order.user?.phone || order.shippingAddress?.phone || '—'}
            </div>
          </div>
        </div>

        <div className="categories-table-card" style={{ padding: '18px 20px' }}>
          <h3
            style={{
              margin: '0 0 10px',
              fontSize: '14px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
            }}
          >
            <MapPin size={15} color="#ff5722" /> Shipping Address
          </h3>
          <div style={{ fontSize: '12.5px', color: '#374151', lineHeight: 1.7 }}>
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
            <div>
              <strong>Phone:</strong> {order.shippingAddress?.phone || '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Items Table */}
      <div className="categories-table-card">
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #f3f4f6', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Package size={16} color="#ff5722" />
          <strong style={{ fontSize: '14px' }}>Order Items ({order.items?.length || 0})</strong>
        </div>

        <div className="categories-table-scroll">
          <table className="categories-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Variant / SKU</th>
                <th>Qty</th>
                <th>Unit Price</th>
                <th>Item Status</th>
                <th style={{ textAlign: 'right' }}>Line Total</th>
              </tr>
            </thead>
            <tbody>
              {(order.items || []).map((item, idx) => (
                <tr key={item._id || `${item.product}-${idx}`}>
                  <td>
                    <div className="category-name-cell">
                      {item.image && (
                        <div className="category-icon-box" style={{ backgroundColor: '#fff' }}>
                          <img src={item.image} alt={item.name} />
                        </div>
                      )}
                      <div>
                        <div className="category-title">{item.name}</div>
                        {item.cancellationReason && (
                          <div className="category-desc" style={{ color: '#dc2626' }}>
                            Reason: {item.cancellationReason}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <div style={{ color: '#4b5563' }}>
                      {[item.selectedColor, item.selectedTier].filter(Boolean).join(' • ') ||
                        'Standard'}
                    </div>
                    {item.sku && <div className="slug-pill" style={{ marginTop: '4px' }}>{item.sku}</div>}
                  </td>
                  <td>{item.quantity}</td>
                  <td>₹{Number(item.salePrice || 0).toLocaleString('en-IN')}</td>
                  <td>
                    <span
                      className={`cat-status-pill ${
                        item.status === 'Cancelled' ? 'blocked' : 'active'
                      }`}
                    >
                      <span className="cat-status-dot" />
                      {item.status || 'Active'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 700 }}>
                    {item.status === 'Cancelled'
                      ? '₹0'
                      : `₹${Number(item.lineTotal || 0).toLocaleString('en-IN')}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Summary Footer */}
        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid #f3f4f6',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <div style={{ width: '100%', maxWidth: '300px', display: 'grid', gap: '6px', fontSize: '12.5px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#4b5563' }}>
              <span>Subtotal (MRP)</span>
              <span>₹{Number(order.subtotalMrp || 0).toLocaleString('en-IN')}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#059669' }}>
              <span>Catalog Discount</span>
              <span>−₹{Number(order.totalDiscount || 0).toLocaleString('en-IN')}</span>
            </div>
            {(order.couponDiscount || 0) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#059669' }}>
                <span>Coupon ({order.coupon?.code})</span>
                <span>−₹{Number(order.couponDiscount).toLocaleString('en-IN')}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#4b5563' }}>
              <span>Taxes / Shipping</span>
              <span>
                {(order.taxAmount || 0) + (order.shippingFee || 0) > 0
                  ? `₹${Number((order.taxAmount || 0) + (order.shippingFee || 0)).toLocaleString('en-IN')}`
                  : 'Included / FREE'}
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
              <span>Grand Total</span>
              <span>₹{Number(order.finalTotal || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}