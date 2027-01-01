// Admin ReturnsPage: review customer return requests, approve/decline, restore stock & credit wallet

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Package,
  PackageCheck,
  RotateCcw,
  Search,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import PageLimitInput from '@/components/common/PageLimitInput';
import { formatDateTime, formatINR, getOrderStatusBadgeStyle } from '@/utils/formatters';
import '@/styles/adminList.css';
import '@/styles/adminConfirmModal.css';
import '@/styles/pages/admin/orders/OrdersPage.css';

const RETURN_TABS = [
  { value: 'All', label: 'All Returns', key: 'all', tone: 'total', icon: RotateCcw },
  { value: 'Requested', label: 'Requested', key: 'requested', tone: 'requested', icon: Clock },
  { value: 'Approved', label: 'Approved', key: 'approved', tone: 'approved', icon: PackageCheck },
  { value: 'Completed', label: 'Completed', key: 'completed', tone: 'completed', icon: CheckCircle2 },
  { value: 'Rejected', label: 'Declined', key: 'rejected', tone: 'declined', icon: XCircle },
];

const RETURN_STATUS_LABEL = {
  Requested: 'Return Requested',
  Approved: 'Approved for Pickup',
  Completed: 'Returned & Refunded',
  Rejected: 'Declined',
};

export default function ReturnsPage() {
  const navigate = useNavigate();
  const [returnsList, setReturnsList] = useState([]);
  const [summary, setSummary] = useState({
    all: 0,
    requested: 0,
    approved: 0,
    completed: 0,
    rejected: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });

  const [actionModal, setActionModal] = useState(null);
  const [adminNote, setAdminNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchReturns = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get('/admin/returns', {
        params: {
          page,
          limit,
          search: appliedSearch,
          status: statusFilter,
        },
      });
      setReturnsList(data.returns || []);
      setSummary(
        data.summary || { all: 0, requested: 0, approved: 0, completed: 0, rejected: 0 }
      );
      setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load return requests');
    } finally {
      setLoading(false);
    }
  }, [page, limit, appliedSearch, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchReturns();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchReturns]);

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

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setStatusFilter('All');
    setPage(1);
  };

  const openActionModal = (order, action, item = null) => {
    setAdminNote('');
    setActionModal({ order, action, item });
  };

  const handleConfirmAction = async (e) => {
    e.preventDefault();
    if (!actionModal || submitting) return;

    try {
      setSubmitting(true);
      const { data } = await axiosInstance.patch(
        `/admin/returns/${actionModal.order._id}`,
        {
          action: actionModal.action,
          adminNote: adminNote.trim(),
          itemId: actionModal.item?._id || undefined,
        }
      );
      toast.success(data.message || 'Return request updated');
      setActionModal(null);
      fetchReturns();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update return request');
    } finally {
      setSubmitting(false);
    }
  };

  const hasActiveFilters = Boolean(appliedSearch) || statusFilter !== 'All';
  const showingFrom = pagination.total === 0 ? 0 : (page - 1) * limit + 1;
  const showingTo = Math.min(page * limit, pagination.total);

  return (
    <div className="categories-page">
      <div className="categories-header-row">
        <div>
          <h1>Returns &amp; Refunds</h1>
          <p>
            Review customer return requests, approve pickups, restore inventory stock, and process
            wallet refunds.
          </p>
        </div>
      </div>

      {/* Clickable Return KPI Cards (User Management Stats Concept) */}
      <div className="return-stats-grid">
        {RETURN_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = statusFilter === tab.value;
          const countValue = Number(summary[tab.key] ?? 0).toLocaleString('en-IN');

          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`return-stat-card ${active ? 'is-selected' : ''}`}
            >
              <div className={`return-stat-icon ${tab.tone}`}>
                <Icon size={18} />
              </div>
              <div className="return-stat-content">
                <span className="return-stat-label">{tab.label}</span>
                <strong className="return-stat-value">{countValue}</strong>
              </div>
            </button>
          );
        })}
      </div>

      {/* Search Toolbar */}
      <div className="categories-toolbar">
        <form onSubmit={handleSearchSubmit} className="categories-search-group">
          <div className="categories-search-box">
            <Search size={15} className="categories-search-icon" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by Order ID, product, or customer..."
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

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClearFilters}
            className="btn-reset-filters"
          >
            <RotateCcw size={13} /> Clear
          </button>
        )}
      </div>

      {/* Returns Table */}
      <div className="categories-table-card">
        <div className="categories-table-scroll">
          <table className="categories-table orders-mobifys-table">
            <thead>
              <tr>
                <th>Order &amp; Date</th>
                <th>Customer</th>
                <th>Returned Items &amp; Reason</th>
                <th>Amount / Refund</th>
                <th>Return Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    <TimelessLoader size="md" label="Loading return requests..." />
                  </td>
                </tr>
              ) : returnsList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    No return requests found.
                  </td>
                </tr>
              ) : (
                returnsList.map((order) => {
                  const effective = order.effectiveReturnStatus || 'Requested';
                  const statusStyle = getOrderStatusBadgeStyle(effective);
                  const returnItems = (order.items || []).filter((item) =>
                    ['Return Requested', 'Return Approved', 'Return Rejected', 'Returned'].includes(
                      item.status
                    )
                  );
                  const displayItems =
                    returnItems.length > 0 ? returnItems : order.items || [];

                  const hasRequested =
                    effective === 'Requested' ||
                    displayItems.some((item) => item.status === 'Return Requested');
                  const hasApproved =
                    effective === 'Approved' ||
                    displayItems.some((item) => item.status === 'Return Approved');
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
                      onClick={(e) => {
                        if (e.target.closest('a, button')) return;
                        if (window.getSelection()?.toString()) return;
                        navigate(`/admin/returns/${order._id}`, {
                          state: { breadcrumbLabel: order.orderNumber },
                        });
                      }}
                    >
                      <td>
                        <Link
                          to={`/admin/orders/${order._id}`}
                          state={{ orderNumber: order.orderNumber }}
                          className="slug-pill orders-id-pill"
                        >
                          {order.orderNumber}
                        </Link>
                        <div className="orders-date-sub" style={{ marginTop: '5px' }}>
                          {formatDateTime(
                            order.returnRequestedAt || order.returnedAt || order.updatedAt
                          )}
                        </div>
                      </td>

                      <td>
                        <div className="orders-customer-cell">
                          <span className="orders-customer-avatar" aria-hidden="true">
                            {customerInitials || 'U'}
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div className="category-title">{customerName}</div>
                            <div className="category-desc">
                              {order.user?.email || order.shippingAddress?.phone || 'â€”'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td style={{ maxWidth: '340px' }}>
                        <div style={{ display: 'grid', gap: '6px' }}>
                          {displayItems.map((item, idx) => (
                            <div
                              key={item._id || `${item.product}-${idx}`}
                              style={{ display: 'flex', alignItems: 'center', gap: '9px' }}
                            >
                              <div className="orders-item-mini-thumb">
                                {item.image ? (
                                  <img src={item.image} alt={item.name} loading="lazy" />
                                ) : (
                                  <Package size={15} />
                                )}
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <div
                                  style={{
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    color: '#111827',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}
                                >
                                  {item.name} Ã— {item.quantity}
                                </div>
                                {(item.returnReason || order.returnReason) && (
                                  <div className="orders-items-sub">
                                    â€œ{item.returnReason || order.returnReason}â€
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                          {order.returnAdminNote && (
                            <div style={{ fontSize: '11px', color: '#4b5563', fontStyle: 'italic' }}>
                              Admin note: {order.returnAdminNote}
                            </div>
                          )}
                        </div>
                      </td>

                      <td>
                        <div className="orders-total-val">
                          {formatINR(order.finalTotal)}
                        </div>
                        <div className="orders-items-sub">
                          {order.paymentMethod || 'COD'} ({order.paymentStatus || 'Pending'})
                        </div>
                        {order.refundCredited && order.refundAmount > 0 && (
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              marginTop: '4px',
                              fontSize: '10.5px',
                              fontWeight: 700,
                              color: '#059669',
                            }}
                          >
                            <Wallet size={11} /> {formatINR(order.refundAmount)} Credited
                          </div>
                        )}
                      </td>

                      <td>
                        <span
                          className="aos-status-pill"
                          style={{ ...statusStyle, whiteSpace: 'nowrap' }}
                        >
                          {RETURN_STATUS_LABEL[effective] || effective}
                        </span>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div
                          style={{
                            display: 'inline-flex',
                            gap: '6px',
                            flexWrap: 'wrap',
                            justifyContent: 'flex-end',
                          }}
                        >
                          {hasRequested && (
                            <>
                              <button
                                type="button"
                                onClick={() => openActionModal(order, 'approve')}
                                className="admin-return-btn is-approve"
                                title="Approve Return Pickup"
                              >
                                <CheckCircle2 size={13} /> Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => openActionModal(order, 'reject')}
                                className="admin-return-btn is-reject"
                                title="Decline Return Request"
                              >
                                <XCircle size={13} /> Decline
                              </button>
                            </>
                          )}
                          {(hasRequested || hasApproved) && (
                            <button
                              type="button"
                              onClick={() => openActionModal(order, 'complete')}
                              className="admin-return-btn is-complete"
                              title="Mark Returned, Restore Stock & Credit Wallet"
                            >
                              <PackageCheck size={13} /> Complete &amp; Refund
                            </button>
                          )}
                          <Link
                            to={`/admin/returns/${order._id}`}
                            state={{ breadcrumbLabel: order.orderNumber }}
                            className="cat-action-btn"
                            title="View Return Details"
                            aria-label={`View return details for ${order.orderNumber}`}
                          >
                            <Eye size={16} />
                          </Link>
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
              Showing {showingFrom}â€“{showingTo} of {pagination.total} returns
            </span>
            <span className="footer-limit-dot">â€¢</span>
            <PageLimitInput
              id="admin-returns-limit"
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
            style={{ maxWidth: '420px' }}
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
              {actionModal.action === 'approve'
                ? `Approve return pickup for order ${actionModal.order.orderNumber}.`
                : actionModal.action === 'reject'
                  ? `Decline the return request for order ${actionModal.order.orderNumber}.`
                  : `Restore stock for returned item(s) on ${actionModal.order.orderNumber}${
                      actionModal.order.paymentStatus === 'Paid'
                        ? ' and credit refund to customer wallet'
                        : ''
                    }.`}
            </p>

            <textarea
              rows={2}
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
                padding: '9px 11px',
                borderRadius: '10px',
                border: '1px solid #d1d5db',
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
                      : 'Complete Return'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
