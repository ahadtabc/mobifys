import { Receipt } from 'lucide-react';
import { formatINR } from '@/utils/formatters';

/**
 * Displays the itemized price breakdown for an admin order.
 */
export default function AdminOrderPriceSummary({ order }) {
  return (
    <div className="aos-panel aos-panel--balanced">
      <div className="aos-info-title" style={{ marginBottom: '2px' }}>
        <Receipt size={14} /> Price Summary
      </div>
      <div className="aos-summary-block">
        <div className="aos-summary-row">
          <span>Subtotal (MRP)</span>
          <span>{formatINR(order.subtotalMrp)}</span>
        </div>
        <div className="aos-summary-row is-green">
          <span>Catalog Discount</span>
          <span>−{formatINR(order.totalDiscount)}</span>
        </div>
        {(order.couponDiscount || 0) > 0 && (
          <div className="aos-summary-row is-green">
            <span>Coupon ({order.coupon?.code})</span>
            <span>−{formatINR(order.couponDiscount)}</span>
          </div>
        )}
        <div className="aos-summary-row">
          <span>Taxes (18% GST) / Shipping</span>
          <span>
            {(order.taxAmount || 0) > 0
              ? formatINR((order.taxAmount || 0) + (order.shippingFee || 0))
              : (order.shippingFee || 0) > 0
                ? `Included / ${formatINR(order.shippingFee)}`
                : 'Included / FREE'}
          </span>
        </div>
        <div className="aos-summary-total">
          <span>Grand Total</span>
          <strong>{formatINR(order.finalTotal)}</strong>
        </div>
      </div>
    </div>
  );
}
