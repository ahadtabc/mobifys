// Cart Item Card: display line item details, availability status, pricing, and quantity controls

import { Link } from 'react-router-dom';
import { Check, Trash2 } from 'lucide-react';

const renderStockLabel = (item, product) => {
  if (!item.isAvailable) {
    return (
      <span style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626' }}>
        Unavailable / Unlisted
      </span>
    );
  }
  if (item.isOutOfStock) {
    return (
      <span style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626' }}>
        Out of Stock
      </span>
    );
  }
  if (item.exceedsStock) {
    return (
      <span style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626' }}>
        Only {product.stock} left in stock
      </span>
    );
  }
  if (item.exceedsMaxLimit) {
    return (
      <span style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626' }}>
        Max {product.maxOrderQuantity || 5} allowed per order
      </span>
    );
  }
  if (product.stock <= 5) {
    return (
      <span style={{ fontSize: '11px', fontWeight: 700, color: '#d97706' }}>
        {product.stock} left
      </span>
    );
  }
  return (
    <span style={{ fontSize: '11px', fontWeight: 700, color: '#059669' }}>
      In Stock
    </span>
  );
};

export default function CartItemCard({
  item,
  updatingId,
  selectionDisabled = false,
  onToggleSelect,
  onQuantityChange,
  onRemoveItem,
}) {
  const p = item.product;
  const itemKey = item._id || p._id;
  const isUpdating = updatingId === itemKey;
  const isSelected = item.isSelected !== false;
  const disabledItem = item.isOutOfStock || !item.isAvailable;
  const itemThumb = item.image || p.images?.[0];
  const discountPct =
    p.regularPrice > p.salePrice
      ? Math.round(((p.regularPrice - p.salePrice) / p.regularPrice) * 100)
      : 0;

  const variantParams = new URLSearchParams();
  if (item.selectedColor) variantParams.set('color', item.selectedColor);
  if (item.selectedTier) variantParams.set('tier', item.selectedTier);
  const variantQuery = variantParams.toString();
  const productUrl = `/products/${p.slug || p._id}${variantQuery ? `?${variantQuery}` : ''}`;

  const variantLines = [
    item.selectedColor ? { label: 'Color', value: item.selectedColor } : null,
    item.selectedTier ? { label: 'Variant', value: item.selectedTier } : null,
    p.sku ? { label: 'SKU', value: p.sku } : null,
  ].filter(Boolean);

  return (
    <div
      className={`cart-item-card ${
        disabledItem || item.exceedsStock || item.exceedsMaxLimit ? 'is-unavailable' : ''
      } ${!isSelected ? 'is-unselected' : ''}`}
    >
      {onToggleSelect && (
        <label className="cart-item-checkbox-label">
          <span className="cart-checkbox-wrap">
            <input
              type="checkbox"
              className="cart-checkbox-native"
              checked={isSelected}
              disabled={selectionDisabled}
              onChange={() => onToggleSelect(item)}
              aria-label={`Select ${p.name}${item.selectedColor ? ` (${item.selectedColor})` : ''}`}
            />
            <span
              className={`cart-checkbox-box ${isSelected ? 'is-checked' : ''}`}
              aria-hidden="true"
            >
              {isSelected && <Check size={12} strokeWidth={3} />}
            </span>
          </span>
        </label>
      )}

      <Link to={productUrl} className="cart-item-thumb-link">
        <img src={itemThumb} alt={p.name} className="cart-item-thumb" />
      </Link>

      <div className="cart-item-info">
        <div className="cart-item-top-row">
          <span
            style={{
              fontSize: '10px',
              fontWeight: 700,
              textTransform: 'uppercase',
              color: '#9ca3af',
            }}
          >
            {p.category?.name || p.brand || 'ROBOTICS'}
          </span>

          {renderStockLabel(item, p)}
        </div>

        <Link to={productUrl} className="cart-item-title">
          {p.name}
        </Link>

        {variantLines.length > 0 && (
          <div className="cart-item-variant">
            {variantLines.map((entry) => (
              <div key={entry.label} className="cart-item-variant-line">
                <span className="cart-item-variant-label">{entry.label}:</span>{' '}
                <span>{entry.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="cart-item-controls-row">
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <strong style={{ fontSize: '17px' }}>
                ₹{Number(p.salePrice).toLocaleString('en-IN')}
              </strong>
              {p.regularPrice > p.salePrice && (
                <span
                  style={{
                    fontSize: '12px',
                    color: '#9ca3af',
                    textDecoration: 'line-through',
                  }}
                >
                  ₹{Number(p.regularPrice).toLocaleString('en-IN')}
                </span>
              )}
              {discountPct > 0 && <span className="cart-item-off">{discountPct}% OFF</span>}
            </div>
            {item.lineSavings > 0 && !disabledItem && (
              <div style={{ fontSize: '11px', color: '#059669', fontWeight: 600 }}>
                You save ₹{item.lineSavings.toLocaleString('en-IN')}
              </div>
            )}
          </div>

          <div className="cart-item-actions">
            <div className="cart-qty-stepper">
              <button
                type="button"
                disabled={disabledItem || isUpdating || item.quantity <= 1}
                onClick={() => onQuantityChange(item, 'decrement')}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span>{item.quantity}</span>
              <button
                type="button"
                disabled={disabledItem || isUpdating}
                onClick={() => onQuantityChange(item, 'increment')}
                aria-label="Increase quantity"
                style={item.quantity >= item.maxAllowed ? { opacity: 0.55 } : undefined}
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onRemoveItem(item)}
              className="cart-remove-btn"
              title="Remove from cart"
              aria-label="Remove from cart"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
