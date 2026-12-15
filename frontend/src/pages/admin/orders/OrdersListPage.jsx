// Admin OrdersListPage: list orders descending by date with search, sort, filter, clear, status update, and pagination

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import MobifysSelect from '@/components/common/MobifysSelect';
import PageLimitInput from '@/components/common/PageLimitInput';
import '@/styles/adminList.css';

const STATUS_FILTER_OPTIONS = [
  { value: 'All', label: 'All Statuses' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Placed', label: 'Placed' },
  { value: 'Confirmed', label: 'Confirmed' },
  { value: 'Shipped', label: 'Shipped' },
  { value: 'Out for Delivery', label: 'Out for Delivery' },
  { value: 'Delivered', label: 'Delivered' },
  { value: 'Cancelled', label: 'Cancelled' },
  { value: 'Returned', label: 'Returned' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'amount-high', label: 'Amount (High–Low)' },
  { value: 'amount-low', label: 'Amount (Low–High)' },
];

const ORDER_STATUS_ACTIONS = [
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

export default function OrdersListPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [updatingId, setUpdatingId] = useState('');

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get('/admin/orders', {
        params: {
          page,
          limit,
          search: appliedSearch,
          status: statusFilter,
          sort: sortBy,
        },
      });
      setOrders(data.orders || []);
      setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [page, limit, appliedSearch, statusFilter, sortBy]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleClearAll = () => {
    setSearchInput('');
    setAppliedSearch('');
    setStatusFilter('All');
    setSortBy('newest');
    setPage(1);
  };

  const handleQuickStatusChange = async (orderId, nextStatus) => {
    try {
      setUpdatingId(orderId);
      const { data } = await axiosInstance.patch(`/admin/orders/${orderId}/status`, {
        status: nextStatus,
      });
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? data.order : o))
      );
      toast.success(data.message || `Order marked ${nextStatus}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update status');
    } finally {
      setUpdatingId('');
    }
  };

  const hasActiveFilters =
    Boolean(appliedSearch) || statusFilter !== 'All' || sortBy !== 'newest';

  const showingFrom =
    pagination.total === 0 ? 0 : (page - 1) * limit + 1;
  const showingTo = Math.min(page * limit, pagination.total);

  return (
    <div className="categories-page">
      <div className="categories-header-row">
        <div>
          <h1>Order Management</h1>
          <p>View customer orders in descending date order, filter, and update fulfillment statuses.</p>
        </div>
      </div>

      {/* Search, Filter, Sort & Clear Toolbar */}
      <div className="categories-toolbar">
        <form onSubmit={handleSearchSubmit} className="categories-search-group">
          <div className="categories-search-box">
            <Search size={15} className="categories-search-icon" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by Order ID, customer, email, or city..."
              className="categories-search-input"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  if (appliedSearch) {
                    setAppliedSearch('');
                    setPage(1);
                  }
                }}
                className="categories-clear-btn"
                title="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <button type="submit" className="btn-search-submit">
            Search
          </button>
        </form>

        <div className="categories-filter-group">
          <MobifysSelect
            id="admin-orders-status-filter"
            className="categories-filter-select"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            options={STATUS_FILTER_OPTIONS}
            prefix="Status:"
            leadingIcon={Filter}
            ariaLabel="Filter orders by status"
          />

          <MobifysSelect
            id="admin-orders-sort"
            className="categories-filter-select"
            value={sortBy}
            onChange={(val) => {
              setSortBy(val);
              setPage(1);
            }}
            options={SORT_OPTIONS}
            prefix="Sort:"
            leadingIcon={ArrowUpDown}
            align="right"
            ariaLabel="Sort orders"
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearAll}
              className="btn-reset-filters"
            >
              <RotateCcw size={13} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Orders Table */}
      <div className="categories-table-card">
        <div className="categories-table-scroll">
          <table className="categories-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Order Date</th>
                <th>Customer Details</th>
                <th>Items &amp; Total</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    No orders found matching your filters.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const isFinalized = ['Delivered', 'Cancelled', 'Returned'].includes(
                    order.status
                  );
                  const badgeStyle = getStatusBadgeStyle(order.status);

                  return (
                    <tr key={order._id}>
                      <td>
                        <span className="slug-pill">{order.orderNumber}</span>
                      </td>

                      <td>
                        <div style={{ fontWeight: 600, color: '#111827' }}>
                          {new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                        <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '2px' }}>
                          {new Date(order.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>

                      <td>
                        <div className="category-title">
                          {order.user?.name ||
                            order.shippingAddress?.recipientName ||
                            'Customer'}
                        </div>
                        <div className="category-desc">
                          {order.user?.email || order.shippingAddress?.phone || '—'}
                        </div>
                      </td>

                      <td>
                        <div style={{ fontWeight: 700, color: '#111827' }}>
                          ₹{Number(order.finalTotal || 0).toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: '11px', color: '#6b7280' }}>
                          {order.items?.length || 0} item(s) • {order.paymentMethod || 'COD'}
                        </div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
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
                          {!isFinalized && (
                            <select
                              aria-label={`Change status for ${order.orderNumber}`}
                              disabled={updatingId === order._id}
                              value={
                                ORDER_STATUS_ACTIONS.includes(order.status)
                                  ? order.status
                                  : 'Pending'
                              }
                              onChange={(e) =>
                                handleQuickStatusChange(order._id, e.target.value)
                              }
                              className="categories-select"
                              style={{ height: '30px', padding: '0 8px', fontSize: '11.5px' }}
                            >
                              {ORDER_STATUS_ACTIONS.map((statusOption) => (
                                <option key={statusOption} value={statusOption}>
                                  {statusOption}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <Link
                          to={`/admin/orders/${order._id}`}
                          className="btn-reset-filters"
                          style={{ height: '32px', padding: '0 12px', color: '#111827' }}
                        >
                          <Eye size={13} /> View Detail
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="categories-footer">
          <div className="categories-footer-left">
            <span>
              Showing {showingFrom}–{showingTo} of {pagination.total} orders
            </span>
            <span className="footer-limit-dot">•</span>
            <PageLimitInput
              id="admin-orders-limit"
              value={limit}
              onChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
            />
          </div>

          <div className="categories-footer-right">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="cat-page-nav-btn"
              aria-label="Previous page"
            >
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
              .slice(Math.max(0, page - 3), page + 2)
              .map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setPage(pageNum)}
                  className={`page-btn ${page === pageNum ? 'active' : ''}`}
                >
                  {pageNum}
                </button>
              ))}
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="cat-page-nav-btn"
              aria-label="Next page"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}