import { Link } from 'react-router-dom';
import { Edit3, MapPin, Plus, Star } from 'lucide-react';

/**
 * Displays saved delivery addresses with selection, default toggle, and add/edit links.
 */
export default function CheckoutAddressSection({
  addresses,
  selectedAddressId,
  onSelectAddress,
  settingDefaultId,
  onSetDefaultAddress,
  returnState,
}) {
  return (
    <div
      className="cart-address-banner"
      style={{ flexDirection: 'column', alignItems: 'stretch' }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <MapPin size={16} color="#ff5722" />
          <strong style={{ fontSize: '14px' }}>Select Delivery Address</strong>
        </div>
        <Link
          to="/profile/addresses/new"
          state={returnState}
          className="cart-address-edit-link"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
        >
          <Plus size={13} /> Add Address
        </Link>
      </div>

      {addresses.length === 0 ? (
        <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '6px' }}>
          No saved addresses found. Add a delivery address before placing an order.
        </p>
      ) : (
        <div style={{ display: 'grid', gap: '8px', marginTop: '10px' }}>
          {addresses.map((addr) => {
            const isSelected = selectedAddressId === addr._id;
            return (
              <label
                key={addr._id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '12px',
                  borderRadius: '10px',
                  border: `1px solid ${isSelected ? '#ff5722' : '#e5e7eb'}`,
                  backgroundColor: isSelected ? '#fff7f2' : '#ffffff',
                  cursor: 'pointer',
                  fontSize: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <input
                    type="radio"
                    name="checkout-address"
                    checked={isSelected}
                    onChange={() => onSelectAddress(addr._id)}
                    style={{ marginTop: '3px', accentColor: '#ff5722' }}
                  />
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <strong>{addr.recipientName || addr.label || 'Home'}</strong>
                      {addr.recipientName && (
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            padding: '2px 7px',
                            borderRadius: '6px',
                            backgroundColor: '#f3f4f6',
                            color: '#374151',
                          }}
                        >
                          {addr.label || 'Home'}
                        </span>
                      )}
                      {addr.isDefault && (
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            backgroundColor: '#ecfdf5',
                            color: '#059669',
                          }}
                        >
                          Default
                        </span>
                      )}
                      {addr.phone && <span style={{ color: '#6b7280' }}>• {addr.phone}</span>}
                    </div>
                    <div style={{ color: '#4b5563', marginTop: '4px' }}>
                      {[addr.address, addr.street, addr.city, addr.state, addr.pin]
                        .filter(Boolean)
                        .join(', ')}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    flexShrink: 0,
                  }}
                >
                  {!addr.isDefault && (
                    <button
                      type="button"
                      disabled={settingDefaultId === addr._id}
                      onClick={(e) => onSetDefaultAddress(e, addr._id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '11px',
                        fontWeight: 600,
                        color: '#374151',
                        background: '#f3f4f6',
                        border: '1px solid #e5e7eb',
                        borderRadius: '6px',
                        padding: '4px 8px',
                        cursor: 'pointer',
                      }}
                    >
                      <Star size={11} />
                      {settingDefaultId === addr._id ? 'Saving...' : 'Set Default'}
                    </button>
                  )}
                  <Link
                    to={`/profile/addresses/edit/${addr._id}`}
                    state={returnState}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '11px',
                      fontWeight: 600,
                      color: '#ff5722',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid #fed7aa',
                      background: '#fff',
                    }}
                  >
                    <Edit3 size={11} /> Edit
                  </Link>
                </div>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
