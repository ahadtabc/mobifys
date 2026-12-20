// Product Buy Panel: pricing, coupons, color/tier selectors, quantity stepper, and purchase actions

import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Heart,
  Layers,
  ShoppingBag,
  Star,
  Ticket,
} from 'lucide-react';
import { resolveColorHex } from '@/utils/colorSwatches';

export default function ProductBuyPanel({
  product,
  avgRatingDisplay,
  reviewCount,
  onScrollToReviews,
  isOutOfStock,
  displayStock,
  displaySalePrice,
  displayRegularPrice,
  discountPct,
  savingsAmount,
  coupons,
  copiedCouponCode,
  onCopyCoupon,
  uniqueColors,
  selectedColor,
  colorImageGroups,
  onSelectColor,
  uniqueTiers,
  selectedTier,
  findVariantFor,
  onSelectTier,
  displayMaxOrderQty,
  clampedQty,
  maxOrderQty,
  setQuantity,
  addingToCart,
  onAddToCart,
  togglingWishlist,
  isWishlisted,
  heartPopping,
  onToggleWishlist,
}) {
  return (
    <div className="pdp-buy-card">
      <div className="pdp-header-block">
        <div className="pdp-eyebrow-row">
          {product.brand && <span className="pdp-brand-chip">{product.brand}</span>}
          {product.category?.name && (
            <span className="pdp-cat-chip">{product.category.name}</span>
          )}
        </div>

        <h1 className="pdp-title">{product.name}</h1>

        <div className="pdp-rating-row">
          <button type="button" onClick={onScrollToReviews} className="pdp-rating-pill">
            <Star size={14} fill="#f59e0b" color="#f59e0b" />
            <strong>{avgRatingDisplay}</strong>
            <span>({reviewCount} Reviews)</span>
          </button>
          <span className="pdp-stock-pill-wrap">
            {isOutOfStock ? (
              <span className="pdp-status-pill out">
                <AlertTriangle size={13} /> Out of Stock
              </span>
            ) : displayStock <= 5 ? (
              <span className="pdp-status-pill low">
                Low Stock (Only {displayStock} left)
              </span>
            ) : (
              <span className="pdp-status-pill in">
                In Stock ({displayStock} available)
              </span>
            )}
          </span>
        </div>
      </div>

      <div className="pdp-price-box">
        <div className="pdp-price-line">
          <span className="pdp-sale-price">
            ₹{displaySalePrice.toLocaleString('en-IN')}
          </span>
          {displayRegularPrice > displaySalePrice && (
            <span className="pdp-mrp-price">
              ₹{displayRegularPrice.toLocaleString('en-IN')}
            </span>
          )}
          {discountPct > 0 && <span className="pdp-off-badge">{discountPct}% OFF</span>}
        </div>
        <div className="pdp-price-subrow">
          <span>Inclusive of 18% GST • Free Express Air Delivery across India</span>
          {savingsAmount > 0 && (
            <strong className="pdp-save-tag">
              Save ₹{savingsAmount.toLocaleString('en-IN')}
            </strong>
          )}
        </div>
      </div>

      {coupons.length > 0 && (
        <div className="pdp-coupons-box">
          <div className="pdp-coupons-head">
            <Ticket size={14} color="#ff5722" />
            <span>Available Offers &amp; Coupons</span>
          </div>
          <div className="pdp-coupons-list">
            {coupons.map((coupon) => {
              const benefit =
                coupon.discountType === 'flat'
                  ? `₹${Number(coupon.discountValue).toLocaleString('en-IN')} OFF`
                  : `${coupon.discountValue}% OFF${
                      coupon.maxDiscountAmount > 0
                        ? ` (up to ₹${Number(coupon.maxDiscountAmount).toLocaleString('en-IN')})`
                        : ''
                    }`;
              const isCopied = copiedCouponCode === coupon.code;
              return (
                <div key={coupon._id || coupon.code} className="pdp-coupon-row">
                  <div className="pdp-coupon-copy">
                    <div className="pdp-coupon-title-line">
                      <span className="pdp-coupon-code">{coupon.code}</span>
                      <strong className="pdp-coupon-benefit">{benefit}</strong>
                    </div>
                    <span className="pdp-coupon-desc">
                      {coupon.title}
                      {coupon.minOrderAmount > 0
                        ? ` • Min order ₹${Number(coupon.minOrderAmount).toLocaleString('en-IN')}`
                        : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCopyCoupon(coupon.code)}
                    className="pdp-coupon-copy-btn"
                  >
                    {isCopied ? <Check size={12} /> : <Copy size={12} />}
                    {isCopied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {uniqueColors.length > 0 && (
        <fieldset className="pdp-variant-group">
          <legend className="pdp-variant-legend">
            <span>Chassis Finish</span>
            <strong className="pdp-variant-selected-val">{selectedColor}</strong>
          </legend>
          <div className="pdp-color-radio-grid">
            {uniqueColors.map((col) => {
              const isSelected = selectedColor === col;
              const customHex = colorImageGroups.find(
                (g) => String(g?.color || '').trim().toLowerCase() === col.trim().toLowerCase()
              )?.hex;
              const swatchHex = customHex || resolveColorHex(col);
              return (
                <label
                  key={col}
                  className={`pdp-color-radio-card ${isSelected ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="pdp-chassis-color"
                    value={col}
                    checked={isSelected}
                    onChange={() => onSelectColor(col)}
                    className="pdp-sr-radio"
                  />
                  <span
                    className="pdp-color-swatch"
                    style={{ backgroundColor: swatchHex }}
                    aria-hidden="true"
                  />
                  <span className="pdp-color-name">{col}</span>
                  <span className="pdp-radio-ring sm" aria-hidden="true" />
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {uniqueTiers.length > 0 && (
        <fieldset className="pdp-variant-group">
          <legend className="pdp-variant-legend">
            <span>
              <Layers size={13} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              Configuration Tier
            </span>
            <strong className="pdp-variant-selected-val">{selectedTier}</strong>
          </legend>

          <div className="pdp-tier-radio-list" role="radiogroup" aria-label="Configuration Tier">
            {uniqueTiers.map((tier) => {
              const isSelected = selectedTier === tier;
              const tierVariant = findVariantFor(selectedColor, tier);
              const tierPrice =
                tierVariant && Number(tierVariant.salePrice) > 0
                  ? Number(tierVariant.salePrice)
                  : Number(product.salePrice || 0);
              const tierRegularPrice =
                tierVariant && Number(tierVariant.regularPrice) > 0
                  ? Number(tierVariant.regularPrice)
                  : Number(product.regularPrice || tierPrice);
              const tierStock =
                tierVariant && tierVariant.stock !== undefined && tierVariant.stock !== null
                  ? Number(tierVariant.stock)
                  : Number(product.stock ?? 0);
              const tierOutOfStock = tierStock <= 0;

              return (
                <label
                  key={tier}
                  className={`pdp-tier-radio-card ${isSelected ? 'selected' : ''} ${
                    tierOutOfStock ? 'unavailable' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="pdp-configuration-tier"
                    value={tier}
                    checked={isSelected}
                    onChange={() => onSelectTier(tier)}
                    className="pdp-sr-radio"
                  />

                  <div className="pdp-tier-radio-left">
                    <span className="pdp-radio-ring" aria-hidden="true" />
                    <div className="pdp-tier-radio-copy">
                      <div className="pdp-tier-title-line">
                        <span className="pdp-tier-name">{tier}</span>
                      </div>
                      <span className="pdp-tier-meta">
                        {tierOutOfStock
                          ? ' Out of stock'
                          : tierStock <= 5
                            ? ` Only ${tierStock} left`
                            : ''}
                      </span>
                    </div>
                  </div>

                  <div className="pdp-tier-radio-right">
                    <strong className="pdp-tier-price">
                      ₹{tierPrice.toLocaleString('en-IN')}
                    </strong>
                    {tierRegularPrice > tierPrice && (
                      <span className="pdp-tier-mrp">
                        ₹{tierRegularPrice.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="pdp-purchase-footer">
        <div className="pdp-qty-row">
          <div className="pdp-qty-label-col">
            <span className="pdp-qty-title">Quantity</span>
            <span className="pdp-qty-limit">Max {displayMaxOrderQty} per order</span>
          </div>

          <div className="pdp-qty-right-col">
            <div className="pdp-qty-stepper">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={isOutOfStock || clampedQty <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span>{clampedQty}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={isOutOfStock || clampedQty >= maxOrderQty}
                onClick={() => setQuantity((q) => Math.min(maxOrderQty, q + 1))}
              >
                +
              </button>
            </div>
            {!isOutOfStock && clampedQty > 1 && (
              <span className="pdp-subtotal-note">
                Subtotal: ₹{(displaySalePrice * clampedQty).toLocaleString('en-IN')}
              </span>
            )}
          </div>
        </div>

        <div className="pdp-cta-row">
          <button
            type="button"
            disabled={isOutOfStock || addingToCart}
            onClick={() => onAddToCart(false)}
            className="btn-pdp-cart"
          >
            <ShoppingBag size={16} />
            {isOutOfStock ? 'Out of Stock' : addingToCart ? 'Adding...' : 'Add to Cart'}
          </button>
          <button
            type="button"
            disabled={isOutOfStock || addingToCart}
            onClick={() => onAddToCart(true)}
            className="btn-pdp-buy"
          >
            {isOutOfStock ? 'Unavailable' : 'Buy Now'} <ArrowRight size={16} />
          </button>
          <button
            type="button"
            disabled={togglingWishlist}
            onClick={onToggleWishlist}
            className={`btn-pdp-wishlist ${isWishlisted ? 'active' : ''} ${
              heartPopping ? 'is-popping' : ''
            }`}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={isWishlisted}
            title={isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
          >
            <Heart
              size={18}
              fill={isWishlisted ? '#ef4444' : 'none'}
              color={isWishlisted ? '#ef4444' : 'currentColor'}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
