// OrdersPage: list customer orders with search, status filtering, pagination, and invoice download

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Package,
  RefreshCw,
  Search,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import MobifysSelect from '@/components/common/MobifysSelect';
import RateProductModal from '@/components/user/catalog/RateProductModal';
import { downloadOrderInvoice } from '@/utils/invoiceDownload';
import {
  canUserRetryPayment,
  getUnavailableRetryWarning,
  getUnpaidOrderWarning,
  openRazorpayPayment,
} from '@/utils/razorpayCheckout';
import { OrderActionModal } from './components/OrderDetailBlocks';
import {
  canUserCancelItem,
  canUserCancelOrder,
  normalizeOrderStatus,
} from './components/orderTimelineVariants';
import OrderTimelineSpotlight from './components/OrderTimelineSpotlight';
import '@/styles/pages/user/account/accountShared.css';

export default function OrdersPage() {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [downloadingId, setDownloadingId] = useState('');
  const [retryingOrderId, setRetryingOrderId] = useState('');
  const [downloadingItemKey, setDownloadingItemKey] = useState('');
  const [actionModal, setActionModal] = useState(null);
  const [submittingCancel, setSubmittingCancel] = useState(false);
  const [rateTarget, setRateTarget] = useState(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get('/user/orders', {
        params: {
          page,
          limit: 8,
          search: searchQuery,
          sort: sortBy,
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
  }, [page, searchQuery, sortBy]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOrders();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchOrders]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearchQuery('');
    setSortBy('newest');
    setPage(1);
  };

  const handleDownloadInvoice = async (order) => {
    try {
      setDownloadingId(order._id);
      await downloadOrderInvoice(order._id, order.orderNumber);
    } catch {
      toast.error('Could not download invoice PDF');
    } finally {
      setDownloadingId('');
    }
  };

  const handleRetryPayment = async (order) => {
    if (!order?._id || retryingOrderId) return;
    try {
      setRetryingOrderId(order._id);
      const { data } = await axiosInstance.post(`/user/orders/${order._id}/razorpay/retry`);
      const { order: refreshedOrder, razorpayOrder } = data;

      openRazorpayPayment({
        order: refreshedOrder,
        razorpayOrder,
        userEmail: user?.email || '',
        description: `Retry Order ${refreshedOrder.orderNumber}`,
        onSdkMissing: (msg) => toast.error(msg),
        onVerified: (verifiedOrder) => {
          toast.success('Payment successful!');
          setOrders((prev) =>
            prev.map((entry) => (entry._id === verifiedOrder._id ? verifiedOrder : entry))
          );
          navigate(`/order-success/${refreshedOrder._id}`, {
            state: { order: verifiedOrder },
          });
        },
        onFailed: (reason) => {
          toast.error(reason);
          navigate(`/payment-failed/${refreshedOrder._id}`, {
            state: { order: refreshedOrder, reason },
          });
        },
        onDismiss: (reason) => {
          navigate(`/payment-failed/${refreshedOrder._id}`, {
            state: { order: refreshedOrder, reason },
          });
        },
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to retry payment');
    } finally {
      setRetryingOrderId('');
    }
  };
  const handleDownloadItemInvoice = async (order, item) => {
    const itemId = String(item?._id || item?.product || '');
    if (!order || !itemId || downloadingItemKey) return;
    const itemKey = `${order._id}:${itemId}`;
    const itemLabel = [item.sku || item.name, item.selectedColor, item.selectedTier]
      .filter(Boolean)
      .join('-');
    try {
      setDownloadingItemKey(itemKey);
      await downloadOrderInvoice(order._id, order.orderNumber, itemId, itemLabel);
    } catch {
      toast.error('Could not download item invoice PDF');
    } finally {
      setDownloadingItemKey('');
    }
  };

  const handleOpenOrderDetails = (e, orderId) => {
    if (e.target.closest('a, button, input, select, textarea')) return;
    if (window.getSelection()?.toString()) return;
    navigate(`/profile/orders/${orderId}`);
  };

  const handleCancelSubmit = async (reasonText = '') => {
    if (!actionModal || submittingCancel) return;
    const cleanReason = String(reasonText || '').trim();
    const targetOrder = actionModal.order;

    try {
      setSubmittingCancel(true);
      let data;
      if (actionModal.type === 'order') {
        const res = await axiosInstance.patch(`/user/orders/${targetOrder._id}/cancel`, {
          reason: cleanReason,
        });
        data = res.data;
      } else if (actionModal.type === 'item') {
        const itemKey = actionModal.item._id || actionModal.item.product;
        const res = await axiosInstance.patch(
          `/user/orders/${targetOrder._id}/items/${itemKey}/cancel`,
          { reason: cleanReason }
        );
        data = res.data;
      }

      if (data?.order) {
        setOrders((prev) =>
          prev.map((entry) => (entry._id === data.order._id ? data.order : entry))
        );
      }
      toast.success(data?.message || 'Order cancelled');
      setActionModal(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not cancel order');
    } finally {
      setSubmittingCancel(false);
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
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 320px', minWidth: 0 }}>
            <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: '360px' }}>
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
                placeholder="Search by Orders or Products"
                style={{
                  width: '100%',
                  height: '38px',
                  padding: '0 34px 0 36px',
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
            <button type="submit" className="btn-account-primary" style={{ height: '38px', padding: '0 16px' }}>
              Search
            </button>
            {(searchQuery || sortBy !== 'newest') && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="btn-account-outline"
                style={{ height: '38px', padding: '0 14px' }}
              >
                Reset
              </button>
            )}
          </div>

          <MobifysSelect
            value={sortBy}
            onChange={(nextSort) => {
              setSortBy(nextSort);
              setPage(1);
            }}
            leadingIcon={ArrowUpDown}
            prefix="Sort"
            align="right"
            variant="toolbar"
            ariaLabel="Sort orders"
            options={[
              { value: 'newest', label: 'Newest First' },
              { value: 'oldest', label: 'Oldest First' },
              { value: 'amount_desc', label: 'Amount: High to Low' },
              { value: 'amount_asc', label: 'Amount: Low to High' },
            ]}
          />
        </form>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="account-coming-soon-card">
          <TimelessLoader size="md" label="Loading your orders..." />
        </div>
      ) : orders.length === 0 ? (
        <div className="account-coming-soon-card">
          <div className="account-coming-soon-icon">
            <Package size={22} />
          </div>
          <h2>No orders found</h2>
          <p>
            {searchQuery
              ? 'No orders match your current search.'
              : 'You have not placed any orders yet.'}
          </p>
          <Link to="/products" className="btn-account-primary">
            Browse Products <ArrowRight size={14} />
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          {orders.map((order) => {
            const canCancel = canUserCancelOrder(order);
            const canRetry = canUserRetryPayment(order);
            const orderTimestamp = new Date(order.createdAt).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            });
            const paymentLabel = [
              order.paymentMethod || 'Online',
              order.paymentStatus || 'Pending',
            ]
              .filter(Boolean)
              .join(' â€¢ ');

            return (
              <div
                key={order._id}
                className="account-order-v2-card"
                tabIndex={0}
                onClick={(e) => handleOpenOrderDetails(e, order._id)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    navigate(`/profile/orders/${order._id}`);
                  }
                }}
              >
                {/* Variant 2 Header Band */}
                <div className="account-order-v2-header">
                  <div className="account-order-v2-meta-group">
                    <div>
                      <span className="account-order-v2-meta-label">Order Placed</span>
                      <span className="account-order-v2-meta-value">{orderTimestamp}</span>
                    </div>
                    <div>
                      <span className="account-order-v2-meta-label">Total</span>
                      <span className="account-order-v2-meta-value">
                        â‚¹{Number(order.finalTotal || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="account-order-v2-meta-label">Payment</span>
                      <span className="account-order-v2-meta-value">{paymentLabel}</span>
                    </div>
                  </div>
                  <div className="account-order-v2-id">ID: {order.orderNumber}</div>
                </div>

                {/* Variant 2 White Body */}
                <div className="account-order-v2-body">
                  <div
                    className="account-order-v2-status-row"
                    style={{ justifyContent: 'flex-end' }}
                  >
                   
                  </div>

                  {/* Product-level Kinetic Laser Telemetry Timelines */}
                  <div style={{ display: 'grid', gap: '10px' }}>
                    {(order.items || []).map((item, idx) => {
                      const showCancelItem = canUserCancelItem(order, item);
                      const showReviewItem =
                        String(item?.status || 'Active').trim().toLowerCase() === 'active' &&
                        normalizeOrderStatus(item?.fulfillmentStatus || order.status) ===
                          'Delivered';
                      const showItemInvoice = (order.items || []).length > 1;
                      const itemKey = `${order._id}:${String(item?._id || item?.product || '')}`;

                      return (
                        <OrderTimelineSpotlight
                          key={item._id || `${item.product}-${idx}`}
                          variant="kinetic-laser-rail"
                          order={order}
                          item={item}
                          actionSlot={
                            showItemInvoice || showCancelItem || showReviewItem ? (
                              <div className="order-item-action-group">
                                {showItemInvoice && (
                                  <button
                                    type="button"
                                    disabled={Boolean(downloadingItemKey)}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDownloadItemInvoice(order, item);
                                    }}
                                    className="btn-account-outline"
                                    style={{
                                      padding: '5px 10px',
                                      fontSize: '11.5px',
                                    }}
                                  >
                                    <Download size={12} />
                                    {downloadingItemKey === itemKey ? 'Preparing...' : 'Invoice'}
                                  </button>
                                )}
                                {showCancelItem && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActionModal({ order, type: 'item', item });
                                    }}
                                    className="btn-account-outline"
                                    style={{
                                      padding: '5px 10px',
                                      fontSize: '11.5px',
                                      color: '#dc2626',
                                      borderColor: '#fecaca',
                                    }}
                                  >
                                    <XCircle size={12} /> Cancel Item
                                  </button>
                                )}
                                {showReviewItem && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const pid =
                                        typeof item.product === 'object'
                                          ? item.product?._id
                                          : item.product;
                                      if (pid) {
                                        setRateTarget({
                                          productId: String(pid),
                                          initialProduct: {
                                            _id: String(pid),
                                            name: item.name,
                                            images: item.image ? [item.image] : [],
                                            variants: [
                                              {
                                                color: item.selectedColor || item.variantColor || '',
                                                tier: item.selectedTier || item.variantTier || 'Standard',
                                                sku: item.sku || '',
                                                isFeatured: true,
                                              },
                                            ],
                                          },
                                          initialReviewAccess: {
                                            canReview: true,
                                            hasReviewed: false,
                                          },
                                        });
                                      }
                                    }}
                                    className="rate-this-product-btn"
                                  >
                                    Rate this product{' '}
                                    <Star size={14} fill="currentColor" strokeWidth={0} />
                                  </button>
                                )}
                              </div>
                            ) : null
                          }
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Variant 2 Footer Action Bar */}
                {(canRetry || order.isRetryStockUnavailable) && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 16px',
                      backgroundColor: order.isRetryStockUnavailable ? '#fef2f2' : '#fffbeb',
                      borderTop: `1px solid ${
                        order.isRetryStockUnavailable ? '#fecaca' : '#fde68a'
                      }`,
                      color: order.isRetryStockUnavailable ? '#b91c1c' : '#92400e',
                      fontSize: '12px',
                      fontWeight: 500,
                    }}
                  >
                    <AlertTriangle
                      size={14}
                      style={{
                        flexShrink: 0,
                        color: order.isRetryStockUnavailable ? '#dc2626' : '#d97706',
                      }}
                    />
                    <span>
                      {order.isRetryStockUnavailable
                        ? getUnavailableRetryWarning(order)
                        : getUnpaidOrderWarning(order)}
                    </span>
                  </div>
                )}

                <div className="account-order-v2-footer">
                  {canRetry && (
                    <button
                      type="button"
                      disabled={retryingOrderId === order._id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRetryPayment(order);
                      }}
                      className="btn-account-primary"
                      style={{ padding: '6px 12px', fontSize: '12px' }}
                    >
                      <RefreshCw size={13} />
                      {retryingOrderId === order._id ? 'Opening...' : 'Retry Payment'}
                    </button>
                  )}
                  {canCancel && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActionModal({ order, type: 'order', item: null });
                      }}
                      className="btn-account-outline"
                      style={{
                        padding: '6px 11px',
                        fontSize: '12px',
                        color: '#dc2626',
                        borderColor: '#fecaca',
                      }}
                    >
                      <XCircle size={13} /> Cancel Order
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={downloadingId === order._id}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownloadInvoice(order);
                    }}
                    className="btn-account-outline"
                    style={{ padding: '6px 11px', fontSize: '12px' }}
                  >
                    <Download size={13} />
                    {downloadingId === order._id ? 'Preparing...' : 'Invoice'}
                  </button>
                  <Link
                    to={`/profile/orders/${order._id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="btn-account-primary"
                    style={{ padding: '6px 13px', fontSize: '12px' }}
                  >
                    View Details <ArrowRight size={13} />
                  </Link>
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

      {actionModal && (
        <OrderActionModal
          key={`${actionModal.order._id}-${actionModal.type}-${actionModal.item?._id || 'all'}`}
          order={actionModal.order}
          actionModal={actionModal}
          submitting={submittingCancel}
          onClose={() => setActionModal(null)}
          onSubmit={handleCancelSubmit}
        />
      )}

      <RateProductModal
        productId={rateTarget?.productId || ''}
        initialProduct={rateTarget?.initialProduct || null}
        initialReviewAccess={rateTarget?.initialReviewAccess || null}
        onClose={() => setRateTarget(null)}
      />
    </div>
  );
}