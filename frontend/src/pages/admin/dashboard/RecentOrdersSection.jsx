// Admin Dashboard: Recent Orders table + Operational Pipeline, Low Stock Alerts & Quick Actions

import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart2,
  Boxes,
  ClipboardList,
  PlusCircle,
  ShoppingBag,
} from 'lucide-react';

const formatINR = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`;

const PIPELINE_STATUSES = [
  { key: 'Pending', label: 'Pending', color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  { key: 'Placed', label: 'Placed', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  { key: 'Shipped', label: 'Shipped', color: '#ea580c', bg: '#fff7ed', border: '#fed7aa' },
  { key: 'Delivered', label: 'Delivered', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  { key: 'Cancelled', label: 'Cancelled', color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
];

export default function RecentOrdersSection({
  recentOrders = [],
  lowStockProducts = [],
  orderStatusSummary = {},
}) {
  return (
    <div className="dash-recent-stack">
      {/* Row 3: Full-Width Recent Orders */}
      <div className="dash-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '16px', color: '#0f172a' }}>
              Recent Orders
            </h2>
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              Latest customer orders with status, payment, and direct details link
            </span>
          </div>

          <Link
            to="/admin/orders"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 12px',
              borderRadius: '999px',
              border: '1px solid #fed7aa',
              background: '#fff7ed',
              color: '#ea580c',
              fontSize: '12px',
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            View All Orders <ArrowRight size={13} />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', fontSize: '12.5px', color: '#64748b' }}>
            No orders placed yet.
          </div>
        ) : (
          <div className="dash-recent-table-wrap">
            <table className="dash-recent-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => {
                  const customerName =
                    order.shippingAddress?.recipientName || order.user?.name || 'Customer';
                  const items = order.items || [];
                  const firstItem = items[0]?.name || 'Hardware Item';
                  const itemLabel =
                    items.length > 1 ? `${firstItem} +${items.length - 1}` : firstItem;
                  const statusStr = String(order.status || 'Pending');
                  const statusClass =
                    statusStr === 'Delivered'
                      ? 'is-delivered'
                      : statusStr === 'Cancelled' || statusStr === 'Returned'
                        ? 'is-cancelled'
                        : '';
                  const placedAt = new Date(order.createdAt).toLocaleString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  });

                  return (
                    <tr key={order._id}>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{order.orderNumber}</div>
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>{placedAt}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#1e293b' }}>{customerName}</div>
                        {order.user?.email && (
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>{order.user.email}</div>
                        )}
                      </td>
                      <td style={{ maxWidth: '190px' }}>
                        <div
                          style={{
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            fontWeight: 500,
                          }}
                          title={itemLabel}
                        >
                          {itemLabel}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          {formatINR(order.finalTotal)}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {order.paymentMethod || 'COD'} • {order.paymentStatus || 'Pending'}
                        </div>
                      </td>
                      <td>
                        <span className={`dash-recent-status ${statusClass}`}>{statusStr}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Link
                          to={`/admin/orders/${order._id}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '5px 10px',
                            borderRadius: '8px',
                            border: '1px solid #e2e8f0',
                            background: '#ffffff',
                            color: '#0f172a',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            textDecoration: 'none',
                          }}
                        >
                          Details <ArrowRight size={12} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Row 4: Equal 3-Column Operations Grid (Order Pipeline, Low Stock Alerts, Quick Actions) */}
      <div className="dash-ops-grid">
        <div className="dash-card" style={{ gap: '12px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '15px', color: '#0f172a' }}>Order Pipeline</h2>
            <span style={{ fontSize: '11.5px', color: '#64748b' }}>
              Live order counts by fulfillment stage
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '8px',
            }}
          >
            {PIPELINE_STATUSES.map((st, idx) => (
              <div
                key={st.key}
                style={{
                  gridColumn: idx === PIPELINE_STATUSES.length - 1 ? '1 / -1' : undefined,
                  padding: '8px 12px',
                  borderRadius: '10px',
                  background: st.bg,
                  border: `1px solid ${st.border}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: st.color }}>
                  {st.label}
                </span>
                <strong style={{ fontSize: '15px', color: '#0f172a' }}>
                  {orderStatusSummary[st.key] || 0}
                </strong>
              </div>
            ))}
          </div>
        </div>

        <div className="dash-card" style={{ gap: '10px', justifyContent: 'flex-start' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <AlertTriangle size={15} color="#ea580c" />
              <h2 style={{ margin: 0, fontSize: '15px', color: '#0f172a' }}>Low Stock Alerts</h2>
            </div>
            <Link
              to="/admin/inventory"
              style={{ fontSize: '11.5px', fontWeight: 700, color: '#ea580c', textDecoration: 'none' }}
            >
              Inventory →
            </Link>
          </div>

          {lowStockProducts.length === 0 ? (
            <p style={{ margin: 'auto 0', fontSize: '12.5px', color: '#059669', fontWeight: 600 }}>
              All active hardware products have healthy stock levels.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {lowStockProducts.map((prod) => (
                <div
                  key={prod._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '7px 10px',
                    borderRadius: '10px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    gap: '8px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 600,
                      color: '#1e293b',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {prod.name}
                  </span>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: prod.stock === 0 ? '#fef2f2' : '#fff7ed',
                      color: prod.stock === 0 ? '#dc2626' : '#ea580c',
                      flexShrink: 0,
                    }}
                  >
                    {prod.stock === 0 ? 'Out of stock' : `${prod.stock} left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="dash-card" style={{ gap: '10px', justifyContent: 'flex-start' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '15px', color: '#0f172a' }}>Quick Actions</h2>
            <span style={{ fontSize: '11.5px', color: '#64748b' }}>
              Jump straight to daily admin workflows
            </span>
          </div>
          <div className="dash-quick-links">
            <Link to="/admin/orders" className="dash-quick-link">
              <ClipboardList size={15} color="#ff5722" /> Manage Orders
            </Link>
            <Link to="/admin/products/add" className="dash-quick-link">
              <PlusCircle size={15} color="#ff5722" /> Add Product
            </Link>
            <Link to="/admin/inventory" className="dash-quick-link">
              <Boxes size={15} color="#ff5722" /> Stock Control
            </Link>
            <Link to="/admin/reports" className="dash-quick-link">
              <BarChart2 size={15} color="#ff5722" /> Sales Reports
            </Link>
            <Link to="/admin/coupons" className="dash-quick-link" style={{ gridColumn: '1 / -1' }}>
              <ShoppingBag size={15} color="#ff5722" /> Coupons &amp; Offers
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
