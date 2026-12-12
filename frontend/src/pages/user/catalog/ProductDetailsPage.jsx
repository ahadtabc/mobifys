// Displays the full detail view for a single product:

import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import InnerImageZoom from 'react-inner-image-zoom';
import 'react-inner-image-zoom/lib/styles.min.css';
import {
  ChevronLeft,
  ChevronRight,
  Star,
  ShoppingBag,
  ArrowRight,
  ZoomIn,
  Maximize2,
  X,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  Layers,
  Ticket,
  Copy,
  Check,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { setUser } from '@/redux/slices/authSlice';
import { setCartData } from '@/redux/slices/cartSlice';
import ProductCard from '@/components/user/catalog/ProductCard';
import copyTextToClipboard from '@/utils/copyTextToClipboard';
import { resolveColorHex } from '@/utils/colorSwatches';
import { recordRecentlyViewedProduct } from '@/utils/recentlyViewed';
import './ProductDetailsPage.css';

export default function ProductDetailsPage() {
  // --- Component State & Hooks ---
  const { idOrSlug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  const [product, setProduct] = useState(null);
  const [unavailableMessage, setUnavailableMessage] = useState('');
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [copiedCouponCode, setCopiedCouponCode] = useState('');
  const [loadedIdOrSlug, setLoadedIdOrSlug] = useState(null);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [isImageZoomed, setIsImageZoomed] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const [selectedColor, setSelectedColor] = useState('');
  const [selectedTier, setSelectedTier] = useState('Standard');
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);

  const [activeTab, setActiveTab] = useState('reviews');
  const [reviewRating, setReviewRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [isStarWaveActive, setIsStarWaveActive] = useState(false);
  const starWaveTimerRef = useRef(null);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loading = loadedIdOrSlug !== idOrSlug;

  // --- Load Data on Mount (useEffect) ---
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    let active = true;

    axiosInstance
      .get(`/products/${idOrSlug}`)
      .then(({ data }) => {
        if (!active) return;
        setUnavailableMessage('');
        const p = data.product;
        setProduct(p);
        recordRecentlyViewedProduct(p);
        setRelatedProducts(data.relatedProducts || []);
        setCoupons(data.coupons || []);
        setActiveImageIdx(0);
        setIsImageZoomed(false);
        setIsLightboxOpen(false);
        setQuantity(1);
        setReviewRating(0);
        setHoverRating(0);
        if (p.variants?.length) {
          const searchParams = new URLSearchParams(location.search);
          const requestedColor = (searchParams.get('color') || '').trim().toLowerCase();
          const requestedTier = (searchParams.get('tier') || '').trim().toLowerCase();

          const matchedByQuery =
            (requestedColor || requestedTier) &&
            (p.variants.find(
              (v) =>
                (!requestedColor || String(v.color || '').trim().toLowerCase() === requestedColor) &&
                (!requestedTier || String(v.tier || '').trim().toLowerCase() === requestedTier)
            ) ||
              p.variants.find(
                (v) => requestedColor && String(v.color || '').trim().toLowerCase() === requestedColor
              ));

          const preferred =
            matchedByQuery ||
            p.variants.find((v) => v.isFeatured && (v.stock ?? p.stock ?? 0) > 0) ||
            p.variants[0];
          setSelectedColor(preferred.color || '');
          setSelectedTier(preferred.tier || 'Standard');
        }
      })
      .catch((err) => {
        if (!active) return;
        setProduct(null);
        setUnavailableMessage(
          err.response?.data?.message ||
            'This product is currently not available or has been unlisted from our catalog.'
        );
      })
      .finally(() => {
        if (active) setLoadedIdOrSlug(idOrSlug);
      });

    return () => {
      active = false;
    };
  }, [idOrSlug, location.search, navigate]);

  useEffect(
    () => () => {
      if (starWaveTimerRef.current) {
        clearTimeout(starWaveTimerRef.current);
      }
    },
    []
  );

  // --- Event Handlers (Clicks / Submits) ---
  const handleSelectReviewStar = (star) => {
    setReviewRating(star);
    setHoverRating(0);
    setIsStarWaveActive(false);
    if (starWaveTimerRef.current) {
      clearTimeout(starWaveTimerRef.current);
    }
    requestAnimationFrame(() => {
      setIsStarWaveActive(true);
      starWaveTimerRef.current = setTimeout(() => {
        setIsStarWaveActive(false);
      }, 700);
    });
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
        const msg =
          err.response?.data?.message || 'This product is no longer available';
        toast.error(msg);
        setProduct(null);
        setUnavailableMessage(msg);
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
    if (!reviewRating || reviewRating < 1) {
      toast.error('Please select a star rating');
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
      setReviewRating(0);
      setReviewComment('');
      toast.success('Review submitted!');
    } catch (err) {
      if (
        err.response?.status === 410 ||
        err.response?.data?.code === 'PRODUCT_UNAVAILABLE'
      ) {
        const msg =
          err.response?.data?.message || 'This product is no longer available';
        toast.error(msg);
        setProduct(null);
        setUnavailableMessage(msg);
        return;
      }
      toast.error(err.response?.data?.message || 'Could not submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  // --- Derived Gallery Images & Lightbox Keyboard Listener ---
  const colorImageGroups = Array.isArray(product?.colorImages) ? product.colorImages : [];
  const selectedColorGroup = selectedColor
    ? colorImageGroups.find(
        (group) =>
          String(group?.color || '').trim().toLowerCase() ===
          selectedColor.trim().toLowerCase()
      )
    : null;
  const productImages =
    selectedColorGroup && Array.isArray(selectedColorGroup.images) && selectedColorGroup.images.length > 0
      ? selectedColorGroup.images
      : Array.isArray(product?.images)
        ? product.images
        : [];
  const safeActiveImageIdx =
    activeImageIdx >= 0 && activeImageIdx < productImages.length ? activeImageIdx : 0;
  const activeImageUrl = productImages[safeActiveImageIdx] || productImages[0] || '';

  useEffect(() => {
    if (!isLightboxOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsLightboxOpen(false);
      } else if (event.key === 'ArrowLeft' && productImages.length > 1) {
        setActiveImageIdx((prev) => {
          const current = prev >= 0 && prev < productImages.length ? prev : 0;
          return (current - 1 + productImages.length) % productImages.length;
        });
      } else if (event.key === 'ArrowRight' && productImages.length > 1) {
        setActiveImageIdx((prev) => {
          const current = prev >= 0 && prev < productImages.length ? prev : 0;
          return (current + 1) % productImages.length;
        });
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, productImages.length]);

  // --- Loading & Empty State Guards ---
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

  if (!product) {
    return (
      <div className="pdp-page">
        <nav className="pdp-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <ChevronRight size={13} />
          <Link to="/products">Catalog</Link>
          <ChevronRight size={13} />
          <span className="pdp-breadcrumb-current">Not Available</span>
        </nav>

        <div className="pdp-unavailable-card" role="status">
          <div className="pdp-unavailable-icon">
            <AlertTriangle size={28} />
          </div>
          <h1>Product Not Available</h1>
          <p>
            {unavailableMessage ||
              'This product is currently unlisted or no longer available in our catalog.'}
          </p>
          <div className="pdp-unavailable-actions">
            <Link to="/products" className="pdp-unavailable-btn-primary">
              Browse Robotics Catalog
              <ArrowRight size={15} />
            </Link>
            <Link to="/" className="pdp-unavailable-btn-secondary">
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // --- Variant Pricing, Stock & Description Calculations ---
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
  const displayMaxOrderQty =
    activeVariant &&
    activeVariant.maxOrderQuantity !== undefined &&
    activeVariant.maxOrderQuantity !== null
      ? Number(activeVariant.maxOrderQuantity)
      : Number(product.maxOrderQuantity || 5);
  const maxOrderQty = Math.max(1, Math.min(displayStock || 1, displayMaxOrderQty));
  const clampedQty = isOutOfStock ? 0 : Math.min(quantity, maxOrderQty);

  const discountPct =
    displayRegularPrice > displaySalePrice
      ? Math.round(((displayRegularPrice - displaySalePrice) / displayRegularPrice) * 100)
      : product.discountPercentage || 0;
  const savingsAmount =
    displayRegularPrice > displaySalePrice ? displayRegularPrice - displaySalePrice : 0;

  const tierDescGroups = Array.isArray(product.tierDescriptions)
    ? product.tierDescriptions
    : [];
  const matchedTierDesc = selectedTier
    ? tierDescGroups.find(
        (td) =>
          String(td?.tier || '').trim().toLowerCase() ===
          String(selectedTier).trim().toLowerCase()
      )
    : null;
  const displayDescription =
    (matchedTierDesc?.description && matchedTierDesc.description.trim()) ||
    product.description ||
    '';

  // --- Variant, Gallery & Coupon Handlers ---
  const handleSelectColor = (colorVal) => {
    setSelectedColor(colorVal);
    setActiveImageIdx(0);
    setIsImageZoomed(false);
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

  const handleSelectImage = (idx) => {
    setActiveImageIdx(idx);
    setIsImageZoomed(false);
  };

  const handleStepImage = (delta) => {
    if (productImages.length <= 1) return;
    setActiveImageIdx((prev) => {
      const current = prev >= 0 && prev < productImages.length ? prev : 0;
      return (current + delta + productImages.length) % productImages.length;
    });
    setIsImageZoomed(false);
  };

  const handleScrollToReviews = () => {
    setActiveTab('reviews');
    const el = document.getElementById('pdp-details-tabs');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopyCoupon = async (code) => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopiedCouponCode(code);
      toast.success(`Coupon ${code} copied! Apply it in your cart.`);
      setTimeout(() => setCopiedCouponCode(''), 2500);
    } else {
      toast.error('Could not copy coupon code');
    }
  };

  const reviewCount = Number(product.ratingsCount || 0);
  const avgRatingDisplay =
    reviewCount > 0 ? Number(product.ratingsAverage || 0).toFixed(1) : '0.0';

  // --- UI Render (JSX) ---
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

      {/* Main Gallery + Purchase Panel */}
      <div className="pdp-top-grid">
        <div className="pdp-gallery-panel">
          {productImages.length > 1 && (
            <div className="pdp-thumbs-rail" aria-label="Product angle thumbnails">
              {productImages.map((imgUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectImage(idx)}
                  aria-label={`View image ${idx + 1}`}
                  aria-current={safeActiveImageIdx === idx ? 'true' : undefined}
                  className={`pdp-thumb-btn ${safeActiveImageIdx === idx ? 'active' : ''}`}
                >
                  <img src={imgUrl} alt={`${product.name} view ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}

          <div className="pdp-main-zoom-stage">
            {discountPct > 0 && (
              <span className="pdp-stage-badge">{discountPct}% OFF</span>
            )}

            {activeImageUrl && !isImageZoomed && (
              <button
                type="button"
                onClick={() => setIsLightboxOpen(true)}
                className="pdp-stage-expand-btn"
                aria-label="Open fullscreen image viewer"
                title="Expand image"
              >
                <Maximize2 size={14} />
              </button>
            )}

            <InnerImageZoom
              key={activeImageUrl}
              src={activeImageUrl}
              zoomSrc={activeImageUrl}
              zoomType="hover"
              moveType="pan"
              zoomScale={1.5}
              zoomPreload={true}
              hideHint={true}
              className="pdp-inner-zoom"
              imgAttributes={{ alt: product.name }}
              afterZoomIn={() => setIsImageZoomed(true)}
              afterZoomOut={() => setIsImageZoomed(false)}
            />

            {productImages.length > 1 && !isImageZoomed && (
              <>
                <button
                  type="button"
                  onClick={() => handleStepImage(-1)}
                  className="pdp-stage-nav-btn prev"
                  aria-label="Previous product image"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepImage(1)}
                  className="pdp-stage-nav-btn next"
                  aria-label="Next product image"
                >
                  <ChevronRight size={16} />
                </button>
              </>
            )}

            {productImages.length > 1 && !isImageZoomed && (
              <span className="pdp-stage-counter">
                {safeActiveImageIdx + 1} / {productImages.length}
              </span>
            )}

            {!isImageZoomed && (
              <span className="pdp-zoom-hint">
                <ZoomIn size={12} /> Hover to inspect
              </span>
            )}
          </div>
        </div>

        {/* Right Purchase Panel */}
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
              <button
                type="button"
                onClick={handleScrollToReviews}
                className="pdp-rating-pill"
              >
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

          {/* Available Coupons */}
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
                        onClick={() => handleCopyCoupon(coupon.code)}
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

          {/* Chassis Color Radio Group */}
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

          {/* Configuration Tier Radio Group */}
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
                        onChange={() => handleSelectTier(tier)}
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
            {/* Quantity Selector */}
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

      {/* Product Highlights Spotlight */}
      <section className="pdp-spotlight-banner">
        <div className="pdp-spotlight-copy">
          <span className="pdp-spotlight-eyebrow">
            <Cpu size={13} /> {product.category?.name || 'AUTONOMOUS HARDWARE'}
          </span>
          <h2>Engineered for Precision &amp; Real-World Autonomy.</h2>
          <p className="pdp-spotlight-desc">{displayDescription}</p>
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
          <img
            src={productImages?.[1] || productImages?.[0] || product.images?.[0]}
            alt={product.name}
          />
        </div>
      </section>

      {/* Tabs: Customer Reviews & System Specs */}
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
                {avgRatingDisplay}
                <span>/ 5.0</span>
              </div>

              <form onSubmit={handleSubmitReview} className="pdp-review-form">
                <div className="pdp-review-label-row">
                  <label className="pdp-review-form-label">Rate this Unit</label>
                  <span className="pdp-star-rating-readout">
                    {hoverRating || reviewRating}.0 / 5.0
                  </span>
                </div>
                <div
                  className="pdp-star-picker"
                  onMouseLeave={() => setHoverRating(0)}
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const displayRating = hoverRating || reviewRating;
                    const isActive = displayRating >= star;
                    const isWaving = isStarWaveActive && star <= reviewRating;

                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverRating(star)}
                        onClick={() => handleSelectReviewStar(star)}
                        aria-label={`Rate ${star} out of 5 stars`}
                        aria-pressed={reviewRating === star}
                        style={{ animationDelay: `${(star - 1) * 45}ms` }}
                        className={`pdp-star-btn ${isActive ? 'active' : ''} ${
                          isWaving ? 'is-waving' : ''
                        }`}
                      >
                        <Star size={26} fill="currentColor" strokeWidth={0} />
                      </button>
                    );
                  })}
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
              {(product.highlights?.length
                ? [displayDescription, ...product.highlights.filter((h) => h !== displayDescription)].filter(Boolean)
                : [displayDescription].filter(Boolean)
              ).map(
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
      {isLightboxOpen && activeImageUrl && (
        <div
          className="pdp-lightbox-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsLightboxOpen(false);
            }
          }}
        >
          <div
            className="pdp-lightbox-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`${product.name} image gallery`}
          >
            <div className="pdp-lightbox-head">
              <div className="pdp-lightbox-title">
                <strong>{product.name}</strong>
                {productImages.length > 1 && (
                  <span>
                    {safeActiveImageIdx + 1} / {productImages.length}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                className="pdp-lightbox-close"
                aria-label="Close fullscreen viewer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="pdp-lightbox-stage">
              {productImages.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleStepImage(-1)}
                  className="pdp-stage-nav-btn prev"
                  aria-label="Previous image"
                >
                  <ChevronLeft size={18} />
                </button>
              )}

              <img
                src={activeImageUrl}
                alt={`${product.name} view ${safeActiveImageIdx + 1}`}
              />

              {productImages.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleStepImage(1)}
                  className="pdp-stage-nav-btn next"
                  aria-label="Next image"
                >
                  <ChevronRight size={18} />
                </button>
              )}
            </div>

            {productImages.length > 1 && (
              <div className="pdp-lightbox-thumbs">
                {productImages.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectImage(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`pdp-thumb-btn ${safeActiveImageIdx === idx ? 'active' : ''}`}
                  >
                    <img src={imgUrl} alt={`${product.name} thumbnail ${idx + 1}`} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {/* Related Products Grid */}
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
