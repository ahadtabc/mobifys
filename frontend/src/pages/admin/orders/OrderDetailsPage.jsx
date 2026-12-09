import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckCircle2, MapPin, User } from 'lucide-react';
import axiosInstance from '../../../api/axiosInstance';
import OrbitLoader from '../../../components/common/OrbitLoader';
import '../../../styles/adminList.css';
import './OrdersPage.css';

const ADMIN_ALLOWED_STATUSES = [
  'Pending',
  'Confirmed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
];

const statusClass = (status = '') =>
  String(status).toLowerCase().replace(/\s+/g, '-');

const formatCurrency = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

const OrderDetailsPage = () => {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState('Pending');
  const [statusNote, setStatusNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadOrder = async () => {
    setLoading(true);
    try {
      const { data } = await axiosInstance.get(`/admin/orders/${orderId}`);
      setOrder(data.order);
      setSelectedStatus(data.order.orderStatus);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Order not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!order) return;

    setUpdatingStatus(true);
    try {
      const { data } = await axiosInstance.patch(`/admin/orders/${order.orderId}/status`, {
        status: selectedStatus,
        note: statusNote.trim(),
      });
      setOrder(data.order);
      setStatusNote('');
      toast.success(data.message || 'Order status updated');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return <OrbitLoader label="Loading order details..." />;
  }

  if (!order) {
    return (
      <div className="admin-list-page">
        <p>Order not found.</p>
        <Link to="/admin/orders" className="admin-btn-secondary">
          Back to Orders
        </Link>
      </div>
    );
  }

  return (
    <div className="admin-list-page">
      <div className="admin-list-header">
        <div>
          <Link
            to="/admin/orders"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: '#475569',
              textDecoration: 'none',
              fontSize: '0.85rem',
              fontWeight: 600,
              marginBottom: 6,
            }}
          >
            <ArrowLeft size={15} /> Back to Orders
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0 }}>{order.orderId}</h1>
            <span className={`admin-order-status ${statusClass(order.orderStatus)}`}>
              {order.orderStatus}
            </span>
          </div>
          <p>
            Ordered on{' '}
            {new Date(order.createdAt).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}{' '}
            • {order.paymentMethod} ({order.paymentStatus})
          </p>
        </div>
      </div>

      <div className="admin-order-detail-grid">
        {/* Left Column: Items & Activity */}
        <div>
          <div className="admin-detail-panel">
            <h3 style={{ margin: '0 0 14px', fontSize: '1.05rem', fontWeight: 700 }}>
              Order Items ({order.items?.length || 0})
            </h3>

            <div className="admin-table-responsive">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Variant</th>
                    <th>Qty</th>
                    <th>Unit Sale</th>
                    <th>Tax</th>
                    <th>Line Total</th>
                    <th>Item Status</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item._id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {item.image && (
                            <img
                              src={item.image}
                              alt={item.name}
                              style={{
                                width: 44,
                                height: 44,
                                objectFit: 'contain',
                                borderRadius: 8,
                                border: '1px solid #e2e8f0',
                                background: '#f8fafc',
                              }}
                            />
                          )}
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.name}</div>
                            {item.sku && (
                              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                SKU: {item.sku}
                              </div>
                            )}
                            {item.cancelReason && (
                              <div style={{ fontSize: '0.75rem', color: '#dc2626' }}>
                                Cancel note: {item.cancelReason}
                              </div>
                            )}
                            {item.returnReason && (
                              <div style={{ fontSize: '0.75rem', color: '#7c3aed' }}>
                                Return reason: {item.returnReason}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ fontSize: '0.84rem' }}>
                        {[item.selectedColor, item.selectedTier].filter(Boolean).join(' / ') || 'Base'}
                      </td>
                      <td style={{ fontWeight: 700 }}>{item.quantity}</td>
                      <td>{formatCurrency(item.unitSale)}</td>
                      <td>{formatCurrency(item.taxAmount)}</td>
                      <td style={{ fontWeight: 700 }}>
                        {formatCurrency((item.lineSale || 0) + (item.taxAmount || 0))}
                      </td>
                      <td>
                        <span className={`admin-order-status ${statusClass(item.itemStatus)}`}>
                          {item.itemStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Status History */}
          <div className="admin-detail-panel">
            <h3 style={{ margin: '0 0 12px', fontSize: '1.05rem', fontWeight: 700 }}>
              Status Audit Trail
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(order.statusHistory || []).map((entry, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                    fontSize: '0.86rem',
                    paddingBottom: 8,
                    borderBottom:
                      idx < order.statusHistory.length - 1 ? '1px solid #f1f5f9' : 'none',
                  }}
                >
                  <div>
                    <strong>{entry.status}</strong>{' '}
                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      ({entry.updatedBy})
                    </span>
                    {entry.note && <div style={{ color: '#475569' }}>{entry.note}</div>}
                  </div>
                  <span style={{ fontSize: '0.78rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                    {new Date(entry.at).toLocaleString('en-IN', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Status Update, Customer, Address, Totals */}
        <div>
          <div className="admin-detail-panel">
            <h3 style={{ margin: '0 0 12px', fontSize: '1.02rem', fontWeight: 700 }}>
              Update Order Status
            </h3>

            <form className="admin-status-control-box" onSubmit={handleStatusSubmit}>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: '#334155',
                    marginBottom: 5,
                  }}
                >
                  Fulfillment Status
                </label>
                <select
                  value={selectedStatus}
                  disabled={order.orderStatus === 'Cancelled'}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  {ADMIN_ALLOWED_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    color: '#334155',
                    marginBottom: 5,
                  }}
                >
                  Internal / Tracking Note (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Dispatched via BlueDart AWB #89124"
                  value={statusNote}
                  disabled={order.orderStatus === 'Cancelled'}
                  onChange={(e) => setStatusNote(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="admin-btn-primary"
                disabled={updatingStatus || order.orderStatus === 'Cancelled'}
                style={{ justifyContent: 'center' }}
              >
                <CheckCircle2 size={16} />
                {updatingStatus ? 'Updating...' : 'Save Order Status'}
              </button>
            </form>
          </div>

          <div className="admin-detail-panel">
            <h3
              style={{
                margin: '0 0 10px',
                fontSize: '1rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <User size={16} /> Customer Info
            </h3>
            <p style={{ margin: 0, fontSize: '0.88rem', color: '#334155', lineHeight: 1.55 }}>
              <strong>{order.userId?.name || order.shippingAddress?.recipientName}</strong>
              <br />
              Email: {order.userId?.email || 'N/A'}
              <br />
              Phone: {order.userId?.phone || order.shippingAddress?.phone}
            </p>
          </div>

          <div className="admin-detail-panel">
            <h3
              style={{
                margin: '0 0 10px',
                fontSize: '1rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <MapPin size={16} /> Shipping Address
            </h3>
            <p style={{ margin: 0, fontSize: '0.88rem', color: '#334155', lineHeight: 1.55 }}>
              <strong>{order.shippingAddress?.recipientName}</strong> (
              {order.shippingAddress?.label})
              <br />
              {order.shippingAddress?.address}
              {order.shippingAddress?.street ? `, ${order.shippingAddress.street}` : ''}
              <br />
              {order.shippingAddress?.city}
              {order.shippingAddress?.state ? `, ${order.shippingAddress.state}` : ''} —{' '}
              <strong>{order.shippingAddress?.pin}</strong>
              <br />
              Phone: {order.shippingAddress?.phone}
            </p>
          </div>

          <div className="admin-detail-panel">
            <h3 style={{ margin: '0 0 12px', fontSize: '1rem', fontWeight: 700 }}>
              Billing Summary
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.88rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Subtotal (MRP)</span>
                <span>{formatCurrency(order.subtotalMrp)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16a34a' }}>
                <span>Product Discount</span>
                <span>- {formatCurrency(order.productDiscount)}</span>
              </div>
              {order.couponDiscount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16a34a' }}>
                  <span>Coupon ({order.couponCode})</span>
                  <span>- {formatCurrency(order.couponDiscount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>GST ({order.taxRate ?? 0}%)</span>
                <span>{formatCurrency(order.taxAmount)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Shipping</span>
                <span>{order.shippingFee > 0 ? formatCurrency(order.shippingFee) : 'FREE'}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingTop: 10,
                  borderTop: '1px dashed #cbd5e1',
                  fontWeight: 800,
                  fontSize: '1.05rem',
                  color: '#0f172a',
                }}
              >
                <span>Grand Total</span>
                <span>{formatCurrency(order.finalAmount)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderDetailsPage;