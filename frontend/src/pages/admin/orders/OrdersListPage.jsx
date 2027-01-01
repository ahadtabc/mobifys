// Admin OrdersListPage: list orders descending by date with search, sort, filter, clear, status update, and pagination

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  Ban,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Layers,
  Package,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import ImagePreviewModal from '@/components/admin/modals/ImagePreviewModal';
import MobifysSelect from '@/components/common/MobifysSelect';
import TimelessLoader from '@/components/common/TimelessLoader';
import PageLimitInput from '@/components/common/PageLimitInput';
import { getOrderStatusBadgeStyle } from '@/utils/formatters';
import AdminOrderCancelModal from './AdminOrderCancelModal';
import '@/styles/adminList.css';
import '@/styles/pages/admin/orders/OrdersPage.css';

const STATUS_FILTER_OPTIONS = [
  { value: 'All', label: 'All Statuses' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Placed', label: 'Placed' },
  { value: 'Confirmed', label: 'Confirmed' },
  { value: 'Packed', label: 'Packed' },
  { value: 'Shipped', label: 'Shipped' },
  { value: 'Out for Delivery', label: 'Out for Delivery' },
  { value: 'Delivered', label: 'Delivered' },
  { value: 'Cancelled', label: 'Cancelled' },
  { value: 'Returned', label: 'Returned' },
];

const ORDER_TYPE_FILTER_OPTIONS = [
  { value: 'All', label: 'All Types' },
  { value: 'single', label: 'Single Product' },
  { value: 'multi', label: 'Multiple Products' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'amount-high', label: 'Amount (Highâ€“Low)' },
  { value: 'amount-low', label: 'Amount (Lowâ€“High)' },
];

function OrderCustomerAvatar({ user, name, initials, onPreview }) {
  const [failedSrc, setFailedSrc] = useState('');
  const profileImage = user?.profileImage || '';
  const hasImage = Boolean(profileImage && failedSrc !== profileImage);

  if (hasImage) {
    return (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onPreview?.({
            imageUrl: profileImage,
            title: name,
            subtitle: user?.email || 'Customer profile image',
          });
        }}
        className="orders-customer-avatar-btn"
        title="Click to preview profile image"
        aria-label={`Preview ${name} profile image`}
      >
        <img
          src={profileImage}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(profileImage)}
          className="orders-customer-avatar-img"
        />
      </button>
    );
  }

  return (
    <span className="orders-customer-avatar" aria-hidden="true">
      {initials || 'U'}
    </span>
  );
}

export default function OrdersListPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [orderTypeFilter, setOrderTypeFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [previewAvatar, setPreviewAvatar] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get('/admin/orders', {
        params: {
          page,
          limit,
          search: appliedSearch,
          status: statusFilter,
          orderType: orderTypeFilter,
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
  }, [page, limit, appliedSearch, statusFilter, orderTypeFilter, sortBy]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOrders();
    }, 0);
    return () => clearTimeout(timer);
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
    setOrderTypeFilter('All');
    setSortBy('newest');
    setPage(1);
  };

  const handleConfirmCancelOrder = async (reason) => {
    if (!cancelTarget || cancelling) return;
    try {
      setCancelling(true);
      const { data } = await axiosInstance.patch(
        `/admin/orders/${cancelTarget._id}/cancel`,
        { reason }
      );
      if (data?.order) {
        setOrders((prev) =>
          prev.map((entry) => (entry._id === data.order._id ? data.order : entry))
        );
      }
      toast.success(data?.message || 'Order cancelled successfully');
      setCancelTarget(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not cancel order');
    } finally {
      setCancelling(false);
    }
  };

  const hasActiveFilters =
    Boolean(appliedSearch) ||
    statusFilter !== 'All' ||
    orderTypeFilter !== 'All' ||
    sortBy !== 'newest';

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
            id="admin-orders-type-filter"
            className="categories-filter-select"
            value={orderTypeFilter}
            onChange={(val) => {
              setOrderTypeFilter(val);
              setPage(1);
            }}
            options={ORDER_TYPE_FILTER_OPTIONS}
            prefix="Order:"
            leadingIcon={Layers}
            ariaLabel="Filter orders by single product or multiple products"
          />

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
          <table className="categories-table orders-mobifys-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Order Date</th>
                <th>Customer Details</th>
                <th>Order Type</th>
                <th>Items &amp; Total</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="table-empty-cell">
                    <TimelessLoader size="md" label="Loading orders..." />
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="table-empty-cell">
                    No orders found matching your filters.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const badgeStyle = getOrderStatusBadgeStyle(order.status);
                  const isFinalized = ['Delivered', 'Cancelled', 'Returned'].includes(
                    order.status
                  );
                  const itemList = order.items || [];
                  const itemCount = itemList.length;
                  const isMultiOrder = itemCount > 1;
                  const cancelledCount = itemList.filter(
                    (item) => item.status === 'Cancelled'
                  ).length;
                  const firstItem = itemList[0];
                  const totalUnits = itemList.reduce(
                    (sum, item) => sum + (Number(item.quantity) || 0),
                    0
                  );
                  const customerName =
                    order.user?.name ||
                    order.shippingAddress?.recipientName ||
                    'Customer';
                  const customerInitials = customerName
                    .split(' ')
                    .filter(Boolean)
                    .map((p) => p[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2);

                  return (
                    <tr
                      key={order._id}
                      className="orders-mobifys-row"
                    >
                      <td>
                        <span className="slug-pill orders-id-pill">
                          {order.orderNumber}
                        </span>
                      </td>

                      <td>
                        <div className="orders-date-primary">
                          {new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                        <div className="orders-date-sub">
                          {new Date(order.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>

                      <td>
                        <div className="orders-customer-cell">
                          <OrderCustomerAvatar
                            user={order.user}
                            name={customerName}
                            initials={customerInitials}
                            onPreview={setPreviewAvatar}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div className="category-title">{customerName}</div>
                            <div className="category-desc">
                              {order.user?.email || order.shippingAddress?.phone || 'â€”'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="orders-type-cell">
                          <span
                            className={`orders-type-pill ${
                              isMultiOrder ? 'is-multi' : 'is-single'
                            }`}
                          >
                            {isMultiOrder ? <Layers size={11} /> : <Package size={11} />}
                            {isMultiOrder ? 'Multiple Products' : 'Single Product'}
                          </span>
                          <span className="orders-type-sub">
                            {itemCount} {itemCount === 1 ? 'product' : 'products'}
                            {cancelledCount > 0 ? ` â€¢ ${cancelledCount} cancelled` : ''}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="orders-items-cell">
                          <div className="orders-item-mini-thumb">
                            {firstItem?.image ? (
                              <img src={firstItem.image} alt={firstItem.name || 'Item'} loading="lazy" />
                            ) : (
                              <Package size={15} />
                            )}
                          </div>
                          <div>
                            <div className="orders-total-val">
                              â‚¹{Number(order.finalTotal || 0).toLocaleString('en-IN')}
                            </div>
                            <div className="orders-items-sub">
                              {totalUnits} {totalUnits === 1 ? 'unit' : 'units'} â€¢{' '}
                              {order.paymentMethod || 'COD'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                          <span
                            className="aos-status-pill"
                            style={{
                              ...badgeStyle,
                              fontSize: '11.5px',
                              padding: '5px 12px',
                            }}
                          >
                            {order.status}
                          </span>
                          {order.returnStatus &&
                            order.returnStatus !== 'None' &&
                            order.status !== 'Returned' && (
                              <span className="orders-return-hint">
                                Return: {order.returnStatus}
                              </span>
                            )}
                        </div>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div className="category-actions">
                          <Link
                            to={`/admin/orders/${order._id}`}
                            state={{ orderNumber: order.orderNumber }}
                            className="cat-action-btn"
                            title="View Order Details"
                            aria-label={`View details for ${order.orderNumber}`}
                          >
                            <Eye size={16} />
                          </Link>
                          <button
                            type="button"
                            disabled={isFinalized}
                            onClick={() => setCancelTarget(order)}
                            className={`cat-action-btn ${
                              isFinalized ? 'is-disabled' : 'delete'
                            }`}
                            title={
                              isFinalized
                                ? `Cannot cancel (${order.status})`
                                : `Cancel order ${order.orderNumber}`
                            }
                            aria-label={`Cancel order ${order.orderNumber}`}
                          >
                            <Ban size={15} strokeWidth={2} />
                          </button>
                        </div>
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
              Showing {showingFrom}â€“{showingTo} of {pagination.total} orders
            </span>
            <span className="footer-limit-dot">â€¢</span>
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
      <ImagePreviewModal
        imageUrl={previewAvatar?.imageUrl}
        title={previewAvatar?.title}
        subtitle={previewAvatar?.subtitle}
        onClose={() => setPreviewAvatar(null)}
      />

      {cancelTarget && (
        <AdminOrderCancelModal
          order={cancelTarget}
          mode="order"
          saving={cancelling}
          onClose={() => setCancelTarget(null)}
          onConfirm={handleConfirmCancelOrder}
        />
      )}
    </div>
  );
}