// ProductDetailsPage: product gallery, variants, reviews, and cart actions

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ChevronRight,
  Star,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  Truck,
  RotateCcw,
  Award,
  ZoomIn,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  Layers,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../../api/axiosInstance';
import { setUser } from '../../redux/slices/authSlice';
import { setCartData } from '../../redux/slices/cartSlice';
import ProductCard from '../../components/user/ProductCard';
import './ProductDetailsPage.css';

// --- Helpers ---
const COLOR_SWATCH_MAP = [
  { keywords: ['obsidian', 'black', 'matte black', 'carbon', 'onyx'], hex: '#111827' },
  { keywords: ['white', 'pearl', 'ivory', 'frost', 'arctic'], hex: '#f3f4f6' },
  { keywords: ['silver', 'steel', 'titanium', 'chrome', 'alu'], hex: '#9ca3af' },
  { keywords: ['grey', 'gray', 'slate', 'graphite', 'space'], hex: '#4b5563' },
  { keywords: ['orange', 'copper', 'amber', 'coral', 'sunset'], hex: '#ff5722' },
  { keywords: ['blue', 'cobalt', 'navy', 'cyan', 'azure'], hex: '#2563eb' },
  { keywords: ['red', 'crimson', 'ruby'], hex: '#dc2626' },
  { keywords: ['green', 'emerald', 'olive', 'mint'], hex: '#059669' },
  { keywords: ['gold', 'champagne', 'brass'], hex: '#d97706' },
];

const resolveColorHex = (colorName = '') => {
  const lower = colorName.toLowerCase();
  const match = COLOR_SWATCH_MAP.find((entry) =>
    entry.keywords.some((kw) => lower.includes(kw))
  );
  return match?.hex || '#ff5722';
};

export default function ProductDetailsPage() {
  // --- State ---
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loadedIdOrSlug, setLoadedIdOrSlug] = useState(null);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50, active: false });

  const [selectedColor, setSelectedColor] = useState('');
  const [selectedTier, setSelectedTier] = useState('Standard');
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);

  const [activeTab, setActiveTab] = useState('reviews');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loading = loadedIdOrSlug !== idOrSlug;

  // --- Effects ---
  useEffect(() => {
    let active = true;

    axiosInstance
      .get(`/products/${idOrSlug}`)
      .then(({ data }) => {
        if (!active) return;
        const p = data.product;
        setProduct(p);
        setRelatedProducts(data.relatedProducts || []);
        setActiveImageIdx(0);
        setQuantity(1);
        if (p.variants?.length) {
          const preferred =
            p.variants.find((v) => v.isFeatured && (v.stock ?? p.stock ?? 0) > 0) ||
            p.variants[0];
          setSelectedColor(preferred.color || '');
          setSelectedTier(preferred.tier || 'Standard');
        }
      })
      .catch((err) => {
        if (!active) return;
        toast.error(
          err.response?.data?.message ||
            'This product is unavailable or unlisted. Redirecting to catalog.'
        );
        navigate('/products', { replace: true });
      })
      .finally(() => {
        if (active) setLoadedIdOrSlug(idOrSlug);
      });

    return () => {
      active = false;
    };
  }, [idOrSlug, navigate]);

  // --- Handlers ---
  const handleMouseMoveZoom = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x, y, active: true });
  };

  const handleAddToCart = async (redirectToCart = false) => {
    if (!user) {
      toast.error('Please sign in to add items to your cart');
      navigate('/login');
      return;
    }

    try {
      setAddingToCart(true);
      const { data } = await axiosInstance.post('/user/cart/add', {
        productId: product._id,
        quantity,
        selectedColor,
        selectedTier,
      });

      dispatch(setCartData(data.cart));
      if (data.wishlist) {
        dispatch(setUser({ ...user, wishlist: data.wishlist }));
      }
      toast.success(data.message || 'Added to cart');
      if (redirectToCart) {
        navigate('/cart');
      }
    } catch (err) {
      if (err.response?.status === 410 || err.response?.data?.code === 'PRODUCT_UNAVAILABLE') {
        toast.error('This product is no longer available');
        navigate('/products', { replace: true });
        return;
      }
      toast.error(err.response?.data?.message || 'Could not add to cart');
    } finally {
      setAddingToCart(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.error('Please sign in to submit a review');
      navigate('/login');
      return;
    }
    try {
      setSubmittingReview(true);
      const { data } = await axiosInstance.post(`/products/${product._id}/reviews`, {
        rating: reviewRating,
        comment: reviewComment,
      });
      setProduct((prev) => ({
        ...prev,
        reviews: data.product.reviews,
        ratingsAverage: data.product.ratingsAverage,
        ratingsCount: data.product.ratingsCount,
      }));
      setReviewComment('');
      toast.success('Review submitted!');
    } catch (err) {
      if (err.response?.status === 410) {
        toast.error('This product is no longer available');
        navigate('/products', { replace: true });
        return;
      }
      toast.error(err.response?.data?.message || 'Could not submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  // --- Derived State ---
  if (loading) {
    return (
      <div className="pdp-page" aria-busy="true" aria-label="Loading product details">
        <div className="pdp-skeleton-bar" style={{ width: '240px', height: '14px' }} />
        <div className="pdp-top-grid">
          <div className="pdp-skeleton-gallery" />
          <div className="pdp-skeleton-panel">
            <div className="pdp-skeleton-bar" style={{ width: '40%', height: '14px' }} />
            <div className="pdp-skeleton-bar" style={{ width: '85%', height: '30px' }} />
            <div className="pdp-skeleton-bar" style={{ width: '100%', height: '84px', borderRadius: '14px' }} />
            <div className="pdp-skeleton-bar" style={{ width: '100%', height: '130px', borderRadius: '14px' }} />
            <div className="pdp-skeleton-bar" style={{ width: '100%', height: '48px', borderRadius: '12px' }} />
          </div>
        </div>
      </div>
    );
  }

  if (!product) return null;

  const variants = Array.isArray(product.variants) ? product.variants : [];
  const uniqueColors = [...new Set(variants.map((v) => v.color).filter(Boolean))];
  const uniqueTiers = [...new Set(variants.map((v) => v.tier).filter(Boolean))];

  const findVariantFor = (colorVal, tierVal) =>
    variants.find(
      (v) =>
        (!colorVal || v.color === colorVal) &&
        (!tierVal || v.tier === tierVal)
    ) ||
    variants.find((v) => v.tier === tierVal) ||
    variants.find((v) => v.color === colorVal) ||
    null;

  const activeVariant = variants.length > 0 ? findVariantFor(selectedColor, selectedTier) : null;

  const displaySalePrice =
    activeVariant && Number(activeVariant.salePrice) > 0
      ? Number(activeVariant.salePrice)
      : Number(product.salePrice || 0);
  const displayRegularPrice =
    activeVariant && Number(activeVariant.regularPrice) > 0
      ? Number(activeVariant.regularPrice)
      : Number(product.regularPrice || displaySalePrice);
  const displayStock =
    activeVariant && activeVariant.stock !== undefined && activeVariant.stock !== null
      ? Number(activeVariant.stock)
      : Number(product.stock ?? 0);
  const displaySku = activeVariant?.sku || product.sku;

  const isOutOfStock = displayStock <= 0;
  const maxOrderQty = Math.max(1, Math.min(displayStock || 1, product.maxOrderQuantity || 5));
  const clampedQty = isOutOfStock ? 0 : Math.min(quantity, maxOrderQty);

  const discountPct =
    displayRegularPrice > displaySalePrice
      ? Math.round(((displayRegularPrice - displaySalePrice) / displayRegularPrice) * 100)
      : product.discountPercentage || 0;
  const savingsAmount =
    displayRegularPrice > displaySalePrice ? displayRegularPrice - displaySalePrice : 0;

  const productImages = Array.isArray(product.images) ? product.images : [];
  const safeActiveImageIdx =
    activeImageIdx >= 0 && activeImageIdx < productImages.length ? activeImageIdx : 0;

  const handleSelectColor = (colorVal) => {
    setSelectedColor(colorVal);
    if (uniqueTiers.length > 0) {
      const exactMatch = variants.find(
        (v) => v.color === colorVal && v.tier === selectedTier
      );
      if (!exactMatch) {
        const compatible = variants.find((v) => v.color === colorVal && v.tier);
        if (compatible?.tier) setSelectedTier(compatible.tier);
      }
    }
  };

  const handleSelectTier = (tierVal) => {
    setSelectedTier(tierVal);
    if (uniqueColors.length > 0) {
      const exactMatch = variants.find(
        (v) => v.tier === tierVal && v.color === selectedColor
      );
      if (!exactMatch) {
        const compatible = variants.find((v) => v.tier === tierVal && v.color);
        if (compatible?.color) setSelectedColor(compatible.color);
      }
    }
  };

  const handleScrollToReviews = () => {
    setActiveTab('reviews');
    const el = document.getElementById('pdp-details-tabs');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // --- Render ---
  return (
    <div className="pdp-page">
      {/* Breadcrumbs */}
      <nav className="pdp-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <ChevronRight size={13} />
        <Link to="/products">Catalog</Link>
        <ChevronRight size={13} />
        {product.category && (
          <>
            <Link to={`/products?category=${product.category.slug}`}>{product.category.name}</Link>
            <ChevronRight size={13} />
          </>
        )}
        <span className="pdp-breadcrumb-current">{product.name}</span>
      </nav>

      {/* Gallery & Purchase Panel */}
      <div className="pdp-top-grid">
        <div className="pdp-gallery-panel">
          <div
            className="pdp-main-zoom-stage"
            onMouseMove={handleMouseMoveZoom}
            onMouseLeave={() => setZoomOrigin((z) => ({ ...z, active: false }))}
          >
            {discountPct > 0 && (
              <span className="pdp-stage-badge">{discountPct}% OFF</span>
            )}
            <img
              src={productImages[safeActiveImageIdx] || productImages[0]}
              alt={product.name}
              style={{
                transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                transform: zoomOrigin.active ? 'scale(1.85)' : 'scale(1)',
              }}
            />
            <span className="pdp-zoom-hint">
              <ZoomIn size={12} /> Hover to inspect
            </span>
          </div>

          {productImages.length > 1 && (
            <div className="pdp-thumbs-row">
              {productImages.map((imgUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={`pdp-thumb-btn ${safeActiveImageIdx === idx ? 'active' : ''}`}
                >
                  <img src={imgUrl} alt={`${product.name} view ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}

          <div className="pdp-trust-strip">
            <div className="pdp-trust-card">
              <span className="pdp-trust-icon">
                <ShieldCheck size={16} />
              </span>
              <div>
                <strong>100% OEM</strong>
                <span>Certified Unit</span>
              </div>
            </div>
            <div className="pdp-trust-card">
              <span className="pdp-trust-icon">
                <Truck size={16} />
              </span>
              <div>
                <strong>Secured Transit</strong>
                <span>Insured Cargo</span>
              </div>
            </div>
            <div className="pdp-trust-card">
              <span className="pdp-trust-icon">
                <RotateCcw size={16} />
              </span>
              <div>
                <strong>7-Day Swap</strong>
                <span>DOA Protection</span>
              </div>
            </div>
            <div className="pdp-trust-card">
              <span className="pdp-trust-icon">
                <Award size={16} />
              </span>
              <div>
                <strong>1-Yr Warranty</strong>
                <span>Official Support</span>
              </div>
            </div>
          </div>
        </div>

        {/* Purchase Panel */}
        <div className="pdp-buy-card">
          <div className="pdp-header-block">
            <div className="pdp-eyebrow-row">
              {product.brand && <span className="pdp-brand-chip">{product.brand}</span>}
              {product.category?.name && (
                <span className="pdp-cat-chip">{product.category.name}</span>
              )}
              {displaySku && <span className="pdp-sku-label">SKU: {displaySku}</span>}
            </div>

            <h1 className="pdp-title">{product.name}</h1>

            <div className="pdp-rating-row">
              <button
                type="button"
                onClick={handleScrollToReviews}
                className="pdp-rating-pill"
              >
                <Star size={14} fill="#f59e0b" color="#f59e0b" />
                <strong>{(product.ratingsAverage || 4.8).toFixed(1)}</strong>
                <span>({product.ratingsCount || 0} Reviews)</span>
              </button>
              <span className="pdp-stock-pill-wrap">
                {isOutOfStock ? (
                  <span className="pdp-status-pill out">
                    <AlertTriangle size={13} /> Out of Stock
                  </span>
                ) : displayStock <= 5 ? (
                  <span className="pdp-status-pill low">
                    Low Stock • Only {displayStock} left
                  </span>
                ) : (
                  <span className="pdp-status-pill in">
                    In Stock • {displayStock} available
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
              <span>Inclusive of GST • Free Express Air Delivery across India</span>
              {savingsAmount > 0 && (
                <strong className="pdp-save-tag">
                  Save ₹{savingsAmount.toLocaleString('en-IN')}
                </strong>
              )}
            </div>
          </div>

          {/* Color Selector */}
          {uniqueColors.length > 0 && (
            <fieldset className="pdp-variant-group">
              <legend className="pdp-variant-legend">
                <span>Chassis Finish</span>
                <strong className="pdp-variant-selected-val">{selectedColor}</strong>
              </legend>
              <div className="pdp-color-radio-grid">
                {uniqueColors.map((col) => {
                  const isSelected = selectedColor === col;
                  const swatchHex = resolveColorHex(col);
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
                        onChange={() => handleSelectColor(col)}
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

          {/* Tier Selector */}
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
                  const tierSku = tierVariant?.sku;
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
                        onChange={() => handleSelectTier(tier)}
                        className="pdp-sr-radio"
                      />

                      <div className="pdp-tier-radio-left">
                        <span className="pdp-radio-ring" aria-hidden="true" />
                        <div className="pdp-tier-radio-copy">
                          <div className="pdp-tier-title-line">
                            <span className="pdp-tier-name">{tier}</span>
                            {tierVariant?.isFeatured && (
                              <span className="pdp-tier-badge">Popular</span>
                            )}
                          </div>
                          <span className="pdp-tier-meta">
                            {tierSku ? `SKU ${tierSku}` : 'Factory calibrated build'}
                            {tierOutOfStock
                              ? ' • Out of stock'
                              : tierStock <= 5
                                ? ` • Only ${tierStock} left`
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
            {/* Quantity Selector */}
            <div className="pdp-qty-row">
              <div className="pdp-qty-label-col">
                <span className="pdp-qty-title">Quantity</span>
                <span className="pdp-qty-limit">Max {product.maxOrderQuantity || 5} per order</span>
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

            {/* Action Buttons */}
            <div className="pdp-cta-row">
              <button
                type="button"
                disabled={isOutOfStock || addingToCart}
                onClick={() => handleAddToCart(false)}
                className="btn-pdp-cart"
              >
                <ShoppingBag size={16} />
                {isOutOfStock ? 'Out of Stock' : addingToCart ? 'Adding...' : 'Add to Cart'}
              </button>
              <button
                type="button"
                disabled={isOutOfStock || addingToCart}
                onClick={() => handleAddToCart(true)}
                className="btn-pdp-buy"
              >
                {isOutOfStock ? 'Unavailable' : 'Buy Now'} <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Spotlight */}
      <section className="pdp-spotlight-banner">
        <div className="pdp-spotlight-copy">
          <span className="pdp-spotlight-eyebrow">
            <Cpu size={13} /> {product.category?.name || 'AUTONOMOUS HARDWARE'}
          </span>
          <h2>Engineered for Precision &amp; Real-World Autonomy.</h2>
          <p className="pdp-spotlight-desc">{product.description}</p>
          {product.highlights?.length > 0 && (
            <ul className="pdp-highlights-list">
              {product.highlights.map((item, idx) => (
                <li key={idx}>
                  <CheckCircle2 size={15} color="#ff5722" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="pdp-spotlight-media">
          <img src={product.images?.[1] || product.images?.[0]} alt={product.name} />
        </div>
      </section>

      {/* Reviews & Specs Tabs */}
      <section id="pdp-details-tabs" className="pdp-tabs-section">
        <div className="pdp-tabs-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'reviews'}
            onClick={() => setActiveTab('reviews')}
            className={`pdp-tab-btn ${activeTab === 'reviews' ? 'active' : ''}`}
          >
            Customer Reviews ({product.reviews?.length || 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'specs'}
            onClick={() => setActiveTab('specs')}
            className={`pdp-tab-btn ${activeTab === 'specs' ? 'active' : ''}`}
          >
            System Specs &amp; Highlights
          </button>
        </div>

        {activeTab === 'reviews' ? (
          <div className="pdp-reviews-grid">
            <div className="pdp-review-summary-card">
              <div className="pdp-score-label">VERIFIED BUYER SCORE</div>
              <div className="pdp-score-value">
                {(product.ratingsAverage || 5.0).toFixed(1)}
                <span>/ 5.0</span>
              </div>

              <form onSubmit={handleSubmitReview} className="pdp-review-form">
                <label className="pdp-review-form-label">Rate this Unit</label>
                <div className="pdp-star-picker">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className={`pdp-star-btn ${reviewRating >= star ? 'active' : ''}`}
                    >
                      {star} ★
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share your hardware experience..."
                  className="pdp-review-textarea"
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="pdp-submit-review-btn"
                >
                  {submittingReview ? 'Submitting...' : 'Submit Your Review'}
                </button>
              </form>
            </div>

            <div className="pdp-reviews-list">
              {(product.reviews || []).length === 0 ? (
                <div className="pdp-review-item-card empty">
                  <p>No customer reviews yet. Be the first to review {product.name}!</p>
                </div>
              ) : (
                product.reviews.map((rev, idx) => (
                  <div key={rev._id || idx} className="pdp-review-item-card">
                    <div className="pdp-review-item-head">
                      <div className="pdp-reviewer-meta">
                        <span className="pdp-reviewer-avatar">
                          {(rev.userName || 'M').charAt(0).toUpperCase()}
                        </span>
                        <strong>{rev.userName}</strong>
                      </div>
                      <span className="pdp-review-stars">
                        {'★'.repeat(rev.rating)}
                      </span>
                    </div>
                    {rev.comment && <p className="pdp-review-comment">{rev.comment}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="pdp-specs-card">
            <div className="pdp-specs-meta-grid">
              <div className="pdp-spec-cell">
                <span>Brand</span>
                <strong>{product.brand || 'Mobifys OEM'}</strong>
              </div>
              <div className="pdp-spec-cell">
                <span>Selected SKU</span>
                <strong>{displaySku || 'N/A'}</strong>
              </div>
              <div className="pdp-spec-cell">
                <span>Category</span>
                <strong>{product.category?.name || 'Autonomous Robotics'}</strong>
              </div>
              <div className="pdp-spec-cell">
                <span>Selected Configuration</span>
                <strong>
                  {[selectedColor, selectedTier].filter(Boolean).join(' • ') || 'Standard'}
                </strong>
              </div>
            </div>

            <ul className="pdp-highlights-list dark">
              {(product.highlights?.length ? product.highlights : [product.description]).map(
                (h, i) => (
                  <li key={i}>
                    <CheckCircle2 size={15} color="#ff5722" />
                    <span>{h}</span>
                  </li>
                )
              )}
            </ul>
          </div>
        )}
      </section>

      {/* Similar Products */}
      {relatedProducts.length > 0 && (
        <section className="pdp-related-section">
          <div className="pdp-related-header">
            <h2>Similar Products</h2>
            <Link to={`/products?category=${product.category?.slug || ''}`}>
              View All <ArrowRight size={14} />
            </Link>
          </div>
          <div className="pdp-related-grid">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel._id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
