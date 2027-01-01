// OrderMetaTrio: customer, shipping, and payment summary cards (extracted from OrderDetailsPage)

import { MapPin, Phone, User, Wallet } from 'lucide-react';
import { formatINR } from '@/utils/formatters';
import { formatPaymentMethodLabel } from './orderDetailsHelpers';

export default function OrderMetaTrio({ order, addr }) {
  return (
<div className="aos-meta-trio">
  <div className="aos-panel aos-panel--balanced">
    <div className="aos-info-block">
      <div className="aos-info-title">
        <User size={14} /> Customer Information
      </div>
      <div className="aos-info-rows">
        <div>
          <span>Name</span>
          <strong>
            {order.user?.name || addr.recipientName || 'Customer'}
          </strong>
        </div>
        <div>
          <span>Email</span>
          <strong>{order.user?.email || '—'}</strong>
        </div>
        <div>
          <span>Phone</span>
          <strong>{order.user?.phone || addr.phone || '—'}</strong>
        </div>
      </div>
    </div>
  </div>

  <div className="aos-panel aos-panel--balanced">
    <div className="aos-info-block">
      <div className="aos-info-title">
        <MapPin size={14} /> Shipping Address
      </div>
      <div className="aos-address-copy">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flexWrap: 'wrap',
            marginBottom: '2px',
          }}
        >
          <strong style={{ color: '#111827', fontSize: '12.5px' }}>
            {addr.recipientName || order.user?.name || addr.label || 'Customer'}
          </strong>
          {addr.label && (
            <span className="aos-addr-tag">{addr.label}</span>
          )}
        </div>
        <p>{[addr.address, addr.street].filter(Boolean).join(', ') || '—'}</p>
        <p>{[addr.city, addr.state, addr.pin].filter(Boolean).join(', ') || '—'}</p>
        <div className="aos-address-phone">
          <Phone size={11} /> {addr.phone || '—'}
        </div>
      </div>
    </div>
  </div>

  <div className="aos-panel aos-panel--balanced">
    <div className="aos-info-block">
      <div className="aos-info-title">
        <Wallet size={14} /> Payment Details
      </div>
      <div className="aos-info-rows">
        <div>
          <span>Method</span>
          <strong>{formatPaymentMethodLabel(order.paymentMethod)}</strong>
        </div>
        <div>
          <span>Status</span>
          <span
            className="aos-status-pill"
            style={{
              fontSize: '10.5px',
              color:
                order.paymentStatus === 'Paid'
                  ? '#059669'
                  : order.paymentStatus === 'Failed'
                    ? '#dc2626'
                    : order.paymentStatus === 'Refunded'
                      ? '#2563eb'
                      : '#d97706',
            }}
          >
            {order.paymentStatus || 'Pending'}
          </span>
        </div>
        <div>
          <span>Amount</span>
          <strong>{formatINR(order.finalTotal)}</strong>
        </div>
      </div>
    </div>
  </div>
</div>
  );
}
