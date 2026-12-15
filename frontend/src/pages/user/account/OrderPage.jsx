// OrdersPage: list customer orders with search, status filtering, pagination, and invoice download

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Package,
  Search,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import './accountShared.css';

const STATUS_TABS = [
  'All',
  'Pending',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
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

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [downloadingId, setDownloadingId] = useState('');

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get('/user/orders', {
        params: {
          page,
          limit: 8,
          search: searchQuery,
          status: statusFilter,
        },
      });
      setOrders(data.orders || []);
      setPagination(data.pagination || { total: 0, totalPages: 1 });
    } catch (err) {
      if (!err?.isBlockedLogout) {
        toast.error(err.response?.data?.message || 'Failed to load orders');
      }
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, statusFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearchQuery('');
    setStatusFilter('All');
    setPage(1);
  };

  const handleDownloadInvoice = async (order) => {
    try {
      setDownloadingId(order._id);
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
      toast.error('Could not download invoice PDF');
    } finally {
      setDownloadingId('');
    }
  };

  return (
    <div className="account-page">
      <div className="account-page-header">
        <div>
          <h1>My Orders</h1>
          <p>Track deliveries, cancel eligible items, download invoices, or request returns.</p>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="account-card" style={{ padding: '16px', gap: '12px' }}>
        <form
          onSubmit={handleSearchSubmit}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}
        >
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#9ca3af',
              }}
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by Order ID (MOB-...), product name, or city..."
              style={{
                width: '100%',
                padding: '9px 34px 9px 36px',
                borderRadius: '10px',
                border: '1px solid #e5e7eb',
                fontSize: '12.5px',
                outline: 'none',
              }}
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  if (searchQuery) {
                    setSearchQuery('');
                    setPage(1);
                  }
                }}
                aria-label="Clear search"
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#9ca3af',
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>
          <button type="submit" className="btn-account-primary" style={{ padding: '9px 16px' }}>
            Search
          </button>
          {(searchQuery || statusFilter !== 'All') && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="btn-account-outline"
              style={{ padding: '9px 14px' }}
            >
              Reset
            </button>
          )}
        </form>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setStatusFilter(tab);
                  setPage(1);
                }}
                style={{
                  padding: '5px 12px',
                  borderRadius: '999px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: `1px solid ${active ? '#ff5722' : '#e5e7eb'}`,
                  backgroundColor: active ? '#fff7ed' : '#ffffff',
                  color: active ? '#ff5722' : '#4b5563',
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="account-coming-soon-card">
          <p style={{ margin: 0 }}>Loading your orders...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="account-coming-soon-card">
          <div className="account-coming-soon-icon">
            <Package size={22} />
          </div>
          <h2>No orders found</h2>
          <p>
            {searchQuery || statusFilter !== 'All'
              ? 'No orders match your current search or filter.'
              : 'You have not placed any orders yet.'}
          </p>
          <Link to="/products" className="btn-account-primary">
            Browse Products <ArrowRight size={14} />
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '12px' }}>
          {orders.map((order) => {
            const badgeStyle = getStatusBadgeStyle(order.status);
            const orderDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });

            return (
              <div
                key={order._id}
                className="account-card"
                style={{ padding: '16px 18px', gap: '12px' }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    paddingBottom: '10px',
                    borderBottom: '1px solid #f3f4f6',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '11px', color: '#9ca3af', fontWeight: 600 }}>
                        ORDER ID
                      </div>
                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#111827' }}>
                        {order.orderNumber}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#9ca3af', fontWeight: 600 }}>
                        PLACED ON
                      </div>
                      <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151' }}>
                        {orderDate}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#9ca3af', fontWeight: 600 }}>
                        TOTAL
                      </div>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#111827' }}>
                        ₹{Number(order.finalTotal || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>

                  <span
                    style={{
                      ...badgeStyle,
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: '999px',
                    }}
                  >
                    {order.status}
                  </span>
                </div>

                {/* Items Preview & Actions */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 240px', minWidth: 0 }}>
                    {order.items?.[0]?.image && (
                      <img
                        src={order.items[0].image}
                        alt={order.items[0].name}
                        style={{
                          width: '52px',
                          height: '52px',
                          objectFit: 'contain',
                          borderRadius: '8px',
                          border: '1px solid #f3f4f6',
                          padding: '3px',
                        }}
                      />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '13px',
                          fontWeight: 600,
                          color: '#111827',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {order.items?.[0]?.name || 'Order Items'}
                        {(order.items?.length || 0) > 1 &&
                          ` + ${order.items.length - 1} more item${order.items.length - 1 > 1 ? 's' : ''}`}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#6b7280', marginTop: '2px' }}>
                        {order.paymentMethod || 'COD'} • {order.shippingAddress?.city || 'Delivery'}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={downloadingId === order._id}
                      onClick={() => handleDownloadInvoice(order)}
                      className="btn-account-outline"
                      style={{ padding: '7px 12px', fontSize: '12px' }}
                    >
                      <Download size={13} />
                      {downloadingId === order._id ? 'Preparing...' : 'Invoice'}
                    </button>
                    <Link
                      to={`/profile/orders/${order._id}`}
                      className="btn-account-primary"
                      style={{ padding: '7px 14px', fontSize: '12px' }}
                    >
                      View Details <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '12px',
            marginTop: '4px',
          }}
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="btn-account-outline"
            style={{ padding: '7px 12px' }}
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#4b5563' }}>
            Page {page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="btn-account-outline"
            style={{ padding: '7px 12px' }}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}