// Cart Order Summary: pricing breakdown, savings badge, and checkout CTA

import { ArrowRight } from 'lucide-react';

export default function CartOrderSummary({
  cart,
  checkingOut,
  grandTotal,
  onProceedToCheckout,
}) {
  return (
    <aside className="cart-summary-card">
      <div className="cart-summary-header">
        <h2>Order Summary</h2>
        <span className="cart-items-count-pill">
          {cart.selectedLineCount !== undefined
            ? `${cart.selectedLineCount} Selected`
            : `${cart.totalItems} Items`}
        </span>
      </div>

      {cart.totalDiscount > 0 && (
        <div className="cart-savings-banner">
          🎉 You are saving ₹{cart.totalDiscount.toLocaleString('en-IN')} on this order!
        </div>
      )}

      <div className="cart-summary-row">
        <span>Subtotal ({cart.totalItems} items)</span>
        <strong>₹{cart.subtotalMrp.toLocaleString('en-IN')}</strong>
      </div>

      <div className="cart-summary-row">
        <span>Retail Hardware Discount</span>
        <strong style={{ color: '#059669' }}>
          −₹{cart.totalDiscount.toLocaleString('en-IN')}
        </strong>
      </div>

      <div className="cart-summary-row">
        <span>Taxes (18% GST)</span>
        <strong style={{ color: '#059669' }}>Included</strong>
      </div>

      <div className="cart-summary-row">
        <span>Specialized Armored Shipping</span>
        <strong style={{ color: '#059669' }}>FREE</strong>
      </div>

      <div className="cart-grand-total-row">
        <div>
          <strong style={{ fontSize: '15px' }}>Grand Total</strong>
          <div style={{ fontSize: '10px', color: '#9ca3af' }}>Inclusive of 18% GST</div>
        </div>
        <span style={{ fontSize: '24px', fontWeight: 800, color: '#ff5722' }}>
          ₹{grandTotal.toLocaleString('en-IN')}
        </span>
      </div>

      <button
        type="button"
        disabled={!cart.canCheckout || checkingOut}
        onClick={onProceedToCheckout}
        className="btn-checkout-primary"
      >
        {checkingOut
          ? 'Verifying Stock...'
          : cart.selectedLineCount === 0
            ? 'Select Items to Checkout'
            : 'Proceed to Checkout'}{' '}
        <ArrowRight size={16} />
      </button>
    </aside>
  );
}
