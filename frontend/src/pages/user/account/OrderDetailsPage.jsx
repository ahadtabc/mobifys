// OrderDetailsPage: inspect order details, cancel order/items, return delivered order, download PDF invoice

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { AlertTriangle, ArrowLeft, Download, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import { formatDateTime } from '@/utils/formatters';
import { downloadOrderInvoice } from '@/utils/invoiceDownload';
import {
  canUserRetryPayment,
  getUnavailableRetryWarning,
  getUnpaidOrderWarning,
  openRazorpayPayment,
} from '@/utils/razorpayCheckout';
import {
  OrderActionModal,
  OrderAddressAndSummary,
  OrderItemsSection,
} from './components/OrderDetailBlocks';
import { getReturnEligibility } from './components/returnHelpers';
import {
  canUserCancelOrder,
  normalizeOrderStatus,
} from './components/orderTimelineVariants';
import '@/styles/pages/user/account/accountShared.css';

export default function OrderDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [downloadingItemId, setDownloadingItemId] = useState('');

  const [actionModal, setActionModal] = useState(null);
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
    const timer = setTimeout(() => {
      fetchOrder();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchOrder]);

  const handleDownloadInvoice = async () => {
    if (!order || downloading) return;
    try {
      setDownloading(true);
      await downloadOrderInvoice(order._id, order.orderNumber);
    } catch {
      toast.error('Failed to download PDF invoice');
    } finally {
      setDownloading(false);
    }
  };

  const handleRetryPayment = async () => {
    if (!order?._id || retrying) return;
    try {
      setRetrying(true);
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
          setOrder(verifiedOrder);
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
      setRetrying(false);
    }
  };
  const handleDownloadItemInvoice = async (item) => {
    const itemKey = String(item?._id || item?.product || '');
    if (!order || !itemKey || downloadingItemId) return;
    const itemLabel = [item.sku || item.name, item.selectedColor, item.selectedTier]
      .filter(Boolean)
      .join('-');
    try {
      setDownloadingItemId(itemKey);
      await downloadOrderInvoice(order._id, order.orderNumber, itemKey, itemLabel);
    } catch {
      toast.error('Failed to download item PDF invoice');
    } finally {
      setDownloadingItemId('');
    }
  };

  const openModal = (type, item = null) => {
    setActionModal({ type, item });
  };

  const handleActionSubmit = async (reasonText = '') => {
    if (!actionModal || submitting) return;

    const cleanReason = String(reasonText || '').trim();
    const isReturnSubmission =
      actionModal.type === 'return' || actionModal.type === 'return-item';

    if (isReturnSubmission && cleanReason.length < 5) {
      toast.error('Please enter a valid reason for returning this product');
      return;
    }

    try {
      setSubmitting(true);
      let data;
      if (actionModal.type === 'order') {
        const res = await axiosInstance.patch(`/user/orders/${id}/cancel`, {
          reason: cleanReason,
        });
        data = res.data;
      } else if (actionModal.type === 'item') {
        const itemKey = actionModal.item._id || actionModal.item.product;
        const res = await axiosInstance.patch(`/user/orders/${id}/items/${itemKey}/cancel`, {
          reason: cleanReason,
        });
        data = res.data;
      } else if (actionModal.type === 'return') {
        const res = await axiosInstance.patch(`/user/orders/${id}/return`, {
          reason: cleanReason,
        });
        data = res.data;
      } else if (actionModal.type === 'return-item') {
        const itemKey = actionModal.item._id || actionModal.item.product;
        const res = await axiosInstance.patch(`/user/orders/${id}/items/${itemKey}/return`, {
          reason: cleanReason,
        });
        data = res.data;
      }

      if (data?.order) setOrder(data.order);
      toast.success(data?.message || 'Order updated');
      setActionModal(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not complete request');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="account-page">
        <div className="account-card">
          <TimelessLoader section label="Loading order details..." />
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

  const normalizedOrderStatus = normalizeOrderStatus(order.status);
  const returnEligibility = getReturnEligibility(order);
  const hasActiveItems = (order.items || []).some(
    (item) => String(item?.status || 'Active').trim().toLowerCase() === 'active'
  );
  const canCancel = canUserCancelOrder(order);
  const canRetry = canUserRetryPayment(order);
  const isOutForDelivery = normalizedOrderStatus === 'Out for Delivery' && hasActiveItems;
  const canReturn =
    normalizedOrderStatus === 'Delivered' &&
    returnEligibility.isWithinWindow &&
    hasActiveItems &&
    !['Requested', 'Approved', 'Completed'].includes(order.returnStatus);
  const hasReturnInfo =
    order.status === 'Returned' ||
    (order.returnStatus && order.returnStatus !== 'None') ||
    Boolean(order.returnReason);

  return (
    <div className="account-page">
      <div className="account-page-header">
        <div>
          <h1>Order {order.orderNumber}</h1>
          <p>
            Placed on {formatDateTime(order.createdAt)} 
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Link to="/profile/orders" className="btn-account-outline">
            <ArrowLeft size={14} /> My Orders
          </Link>
          {canRetry && (
            <button
              type="button"
              disabled={retrying}
              onClick={handleRetryPayment}
              className="btn-account-primary"
            >
              <RefreshCw size={14} />
              {retrying ? 'Opening Razorpay...' : 'Retry Payment'}
            </button>
          )}
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadInvoice}
            className="btn-account-primary"
          >
            {downloading ? (
              <TimelessLoader inline size="xs" tone="light" label="Downloading..." />
            ) : (
              <>
                <Download size={14} />
                Download Invoice
              </>
            )}
          </button>
        </div>
      </div>

      {(canRetry || order.isRetryStockUnavailable) && (
        <div
          className="account-card"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 16px',
            backgroundColor: order.isRetryStockUnavailable ? '#fef2f2' : '#fffbeb',
            borderColor: order.isRetryStockUnavailable ? '#fecaca' : '#fde68a',
            color: order.isRetryStockUnavailable ? '#b91c1c' : '#92400e',
            fontSize: '12.5px',
            fontWeight: 500,
          }}
        >
          <AlertTriangle
            size={16}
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

      {(order.cancellationReason || hasReturnInfo) && (
        <div
          className="account-card"
          style={{
            padding: '12px 16px',
            backgroundColor: hasReturnInfo ? '#fffaf7' : '#fef2f2',
            borderColor: hasReturnInfo ? '#ffd5c2' : '#fecaca',
            gap: '4px',
          }}
        >
          <strong style={{ fontSize: '12.5px', color: '#111827' }}>
            {hasReturnInfo
              ? `Return Status: ${
                  order.returnStatus && order.returnStatus !== 'None'
                    ? order.returnStatus
                    : 'Completed'
                }`
              : 'Cancellation Reason'}
          </strong>
          {(order.returnReason || order.cancellationReason) && (
            <span style={{ fontSize: '12.5px', color: '#4b5563' }}>
              Reason: {order.returnReason || order.cancellationReason}
            </span>
          )}
          {order.returnAdminNote && (
            <span style={{ fontSize: '12px', color: '#6b7280' }}>
              Admin Note: {order.returnAdminNote}
            </span>
          )}
          {order.refundCredited && order.refundAmount > 0 && (
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#059669' }}>
              â‚¹{Number(order.refundAmount).toLocaleString('en-IN')} credited to your Mobifys Wallet
            </span>
          )}
        </div>
      )}

      <OrderItemsSection
        order={order}
        canCancel={canCancel}
        isOutForDelivery={isOutForDelivery}
        canReturn={canReturn}
        returnEligibility={returnEligibility}
        downloadingItemId={downloadingItemId}
        onDownloadItemInvoice={handleDownloadItemInvoice}
        onOpenModal={openModal}
      />

      <OrderAddressAndSummary order={order} />

      {actionModal && (
        <OrderActionModal
          key={`${actionModal.type}-${actionModal.item?._id || 'all'}`}
          order={order}
          actionModal={actionModal}
          returnDeadline={returnEligibility.deadline}
          submitting={submitting}
          onClose={() => setActionModal(null)}
          onSubmit={handleActionSubmit}
        />
      )}
    </div>
  );
}
