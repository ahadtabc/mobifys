import { Banknote, CreditCard, Wallet } from 'lucide-react';
import { RAZORPAY_MAX_AMOUNT_INR } from '@/utils/razorpayCheckout';

/**
 * Payment method selector for COD, Online Payment (Razorpay), and Mobifys Wallet.
 */
export default function CheckoutPaymentSection({
  paymentMethod,
  onSelectMethod,
  finalTotal,
  walletBalance,
}) {
  const totalAmount = Number(finalTotal || 0);
  const exceedsRazorpayLimit = totalAmount > RAZORPAY_MAX_AMOUNT_INR;
  const hasEnoughWallet = walletBalance >= totalAmount;

  const optionStyle = (selected, disabled = false) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px 12px',
    borderRadius: '10px',
    border: selected ? '1px solid #ff5722' : '1px solid #e5e7eb',
    backgroundColor: selected ? '#fff7f2' : '#ffffff',
    fontSize: '12.5px',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.6 : 1,
  });

  return (
    <div
      className="cart-address-banner"
      style={{ flexDirection: 'column', alignItems: 'stretch', gap: '8px' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Banknote size={16} color="#ff5722" />
        <strong style={{ fontSize: '14px' }}>Payment Method</strong>
      </div>

      <label style={optionStyle(paymentMethod === 'COD')}>
        <input
          type="radio"
          name="payment-method"
          checked={paymentMethod === 'COD'}
          onChange={() => onSelectMethod('COD')}
          style={{ accentColor: '#ff5722' }}
        />
        <div>
          <strong>Cash on Delivery (COD)</strong>
          <div style={{ color: '#6b7280', fontSize: '11.5px', marginTop: '2px' }}>
            Pay in cash or UPI upon delivery of your order.
          </div>
        </div>
      </label>

      <label style={optionStyle(paymentMethod === 'RAZORPAY', exceedsRazorpayLimit)}>
        <input
          type="radio"
          name="payment-method"
          checked={paymentMethod === 'RAZORPAY'}
          disabled={exceedsRazorpayLimit}
          onChange={() => onSelectMethod('RAZORPAY')}
          style={{ accentColor: '#ff5722' }}
        />
        <CreditCard size={16} color="#ff5722" />
        <div>
          <strong>Online Payment (Razorpay)</strong>
          <div style={{ color: '#6b7280', fontSize: '11.5px', marginTop: '2px' }}>
            {exceedsRazorpayLimit
              ? `Razorpay online payments are limited to ₹${RAZORPAY_MAX_AMOUNT_INR.toLocaleString('en-IN')} per order.`
              : 'Pay securely via UPI, Cards, or Netbanking (Test Mode).'}
          </div>
        </div>
      </label>

      <label style={optionStyle(paymentMethod === 'WALLET', !hasEnoughWallet)}>
        <input
          type="radio"
          name="payment-method"
          checked={paymentMethod === 'WALLET'}
          disabled={!hasEnoughWallet}
          onChange={() => onSelectMethod('WALLET')}
          style={{ accentColor: '#ff5722' }}
        />
        <Wallet size={16} color="#ff5722" />
        <div>
          <strong>
            Mobifys Wallet (Available: ₹{walletBalance.toLocaleString('en-IN')})
          </strong>
          <div style={{ color: '#6b7280', fontSize: '11.5px', marginTop: '2px' }}>
            {hasEnoughWallet
              ? 'Pay instantly using your wallet balance.'
              : 'Insufficient wallet balance for this order.'}
          </div>
        </div>
      </label>
    </div>
  );
}
