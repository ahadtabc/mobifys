import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, RotateCcw, Search } from 'lucide-react';
import axiosInstance from '../../../api/axiosInstance';
import OrbitLoader from '../../../components/common/OrbitLoader';
import PageLimitInput from '../../../components/common/PageLimitInput';
import '../../../styles/adminList.css';
import './OrdersPage.css';

const ORDER_STATUS_OPTIONS = [
  'all',
  'Pending',
  'Confirmed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Return Requested',
  'Returned',
];

const statusClass = (status = '') =>
  String(status).toLowerCase().replace(/\s+/g, '-');

const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const OrdersListPage = () => {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({ total: 0, active: 0, delivered: 0, cancelled: 0 });
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalOrders: 0,
    showingFrom: 0,
    showingTo: 0,
  });

  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('latest');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    axiosInstance
      .get('/admin/orders', {
        params: {
          page,
          limit,
          search: debouncedSearch,
          status: statusFilter,
          sort,
        },
      })
      .then(({ data }) => {
        if (!active) return;
        setOrders(data.orders || []);
        setStats(data.stats || { total: 0, active: 0, delivered: 0, cancelled: 0 });
        setPagination(data.pagination || { currentPage: 1, totalPages: 1, totalOrders: 0 });
      })
      .catch((error) => {
        if (active) {
          toast.error(error.response?.data?.message || 'Failed to load orders');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, limit, debouncedSearch, statusFilter, sort]);

  const hasActiveFilters =
    Boolean(debouncedSearch) || statusFilter !== 'all' || sort !== 'latest';

  const handleClearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter('all');
    setSort('latest');
    setPage(1);
  };

  return (
    <div className="admin-list-page">
      <div className="admin-list-header">
        <div>
          <h1>Order Management</h1>
          <p>Monitor customer orders, update fulfillment stages, and handle returns.</p>
        </div>
      </div>

      {/* Stats */}
      <div className="admin-orders-stats">
        <div className="admin-stat-box">
          <span>Total Orders</span>
          <strong>{stats.total}</strong>
        </div>
        <div className="admin-stat-box">
          <span>In Progress</span>
          <strong>{stats.active}</strong>
        </div>
        <div className="admin-stat-box">
          <span>Delivered</span>
          <strong style={{ color: '#16a34a' }}>{stats.delivered}</strong>
        </div>
        <div className="admin-stat-box">
          <span>Cancelled</span>
          <strong style={{ color: '#dc2626' }}>{stats.cancelled}</strong>
        </div>
      </div>

      {/* Toolbar */}
      <div className="admin-list-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="admin-search-input" style={{ flex: 1, minWidth: 230 }}>
          <Search size={16} />
          <input
            type="text"
            placeholder="Search Order ID, user name, phone, city, product..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="admin-filter-select"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          {ORDER_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st === 'all' ? 'All Statuses' : st}
            </option>
          ))}
        </select>

        <select
          className="admin-filter-select"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
        >
          <option value="latest">Newest First (Order Date ↓)</option>
          <option value="oldest">Oldest First (Order Date ↑)</option>
          <option value="amount_desc">Amount: High to Low</option>
          <option value="amount_asc">Amount: Low to High</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={handleClearFilters}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <RotateCcw size={14} /> Clear
          </button>
        )}

        <PageLimitInput
          value={limit}
          onChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
        />
      </div>

      {/* Table */}
      <div className="admin-table-card">
        {loading ? (
          <OrbitLoader label="Loading orders..." />
        ) : orders.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
            No orders found matching your criteria.
          </div>
        ) : (
          <div className="admin-table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Order Date</th>
                  <th>Customer Details</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order._id}>
                    <td>
                      <span className="admin-order-id">{order.orderId}</span>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {order.paymentMethod} • {order.paymentStatus}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.84rem', color: '#334155' }}>
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.88rem' }}>
                        {order.userId?.name || order.shippingAddress?.recipientName || 'Customer'}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                        {order.userId?.email || ''}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                        {order.shippingAddress?.phone} • {order.shippingAddress?.city}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                      {order.items?.reduce((sum, i) => sum + i.quantity, 0)} unit(s)
                    </td>
                    <td style={{ fontWeight: 700, color: '#0f172a' }}>
                      ₹{Number(order.finalAmount).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className={`admin-order-status ${statusClass(order.orderStatus)}`}>
                        {order.orderStatus}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Link
                        to={`/admin/orders/${order.orderId}`}
                        className="admin-btn-secondary"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <Eye size={14} /> View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && pagination.totalOrders > 0 && (
          <div className="admin-pagination-bar">
            <span>
              Showing {pagination.showingFrom}–{pagination.showingTo} of {pagination.totalOrders}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </button>
              <span style={{ alignSelf: 'center', fontSize: '0.85rem', fontWeight: 600 }}>
                Page {pagination.currentPage} / {pagination.totalPages}
              </span>
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OrdersListPage;