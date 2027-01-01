// ProductDetailsPage: orchestrates product detail fetching, variant selection, cart/wishlist, and modular display blocks

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import 'react-inner-image-zoom/lib/styles.min.css';
import { AlertTriangle, ArrowRight, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { readCachedApi, swrGet } from '@/utils/apiCache';
import { useLiveCatalogRefresh } from '@/hooks/useLiveCatalogRefresh';
import { setUser } from '@/redux/slices/authSlice';
import { setCartData } from '@/redux/slices/cartSlice';
import ProductCard from '@/components/user/catalog/ProductCard';
import TimelessLoader from '@/components/common/TimelessLoader';
import copyTextToClipboard from '@/utils/copyTextToClipboard';
import { recordRecentlyViewedProduct } from '@/utils/recentlyViewed';
import ProductGalleryPanel from './components/ProductGalleryPanel';
import ProductBuyPanel from './components/ProductBuyPanel';
import ProductSpecsSpotlight from './components/ProductSpecsSpotlight';
import ProductDetailsTabs from './components/ProductDetailsTabs';
import ProductLightboxModal from './components/ProductLightboxModal';
import '@/styles/pages/user/catalog/ProductDetailsPage.css';

export default function ProductDetailsPage() {
  const { idOrSlug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  const initialDetail = readCachedApi(`/products/${idOrSlug}`);
  const [product, setProduct] = useState(() => initialDetail?.product || null);
  const [unavailableMessage, setUnavailableMessage] = useState('');
  const [relatedProducts, setRelatedProducts] = useState(
    () => initialDetail?.relatedProducts || []
  );
  const [coupons, setCoupons] = useState(() => initialDetail?.coupons || []);
  const [reviewAccess, setReviewAccess] = useState(
    () => initialDetail?.reviewAccess || { canReview: false, hasReviewed: false }
  );
  const [copiedCouponCode, setCopiedCouponCode] = useState('');
  const [loadedIdOrSlug, setLoadedIdOrSlug] = useState(() =>
    initialDetail?.product ? idOrSlug : null
  );

  useEffect(() => {
    if (product?.name) {
      document.title = `${product.name} | Mobifys`;
    }
  }, [product?.name]);

  const initialVariant = (() => {
    const p = initialDetail?.product;
    if (!p?.variants?.length) return null;
    const sp = new URLSearchParams(location.search);
    const requestedColor = (sp.get('color') || '').trim().toLowerCase();
    const requestedTier = (sp.get('tier') || '').trim().toLowerCase();
    return (
      ((requestedColor || requestedTier) &&
        (p.variants.find(
          (v) =>
            (!requestedColor || String(v.color || '').trim().toLowerCase() === requestedColor) &&
            (!requestedTier || String(v.tier || '').trim().toLowerCase() === requestedTier)
        ) ||
          p.variants.find(
            (v) => requestedColor && String(v.color || '').trim().toLowerCase() === requestedColor
          ))) ||
      p.variants.find((v) => v.isFeatured && (v.stock ?? p.stock ?? 0) > 0) ||
      p.variants[0]
    );
  })();

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [isImageZoomed, setIsImageZoomed] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const [selectedColor, setSelectedColor] = useState(() => initialVariant?.color || '');
  const [selectedTier, setSelectedTier] = useState(
    () => initialVariant?.tier || 'Standard'
  );
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [togglingWishlist, setTogglingWishlist] = useState(false);
  const [heartPopping, setHeartPopping] = useState(false);


  const loading = loadedIdOrSlug !== idOrSlug;

  // --- Load Product Data ---
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    let active = true;

    const applyDetailPayload = (data) => {
      if (!active || !data?.product) return;
      setUnavailableMessage('');
      const p = data.product;
      setProduct(p);
      recordRecentlyViewedProduct(p);
      setRelatedProducts(data.relatedProducts || []);
      setCoupons(data.coupons || []);
      setReviewAccess(data.reviewAccess || { canReview: false, hasReviewed: false });
      setActiveImageIdx(0);
      setIsImageZoomed(false);
      setIsLightboxOpen(false);
      setQuantity(1);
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
    };

    swrGet(`/products/${idOrSlug}`, undefined, {
      ttlMs: 20000,
      onRevalidate: (freshData) => {
        if (!active || !freshData?.product) return;
        setProduct(freshData.product);
        setRelatedProducts(freshData.relatedProducts || []);
        setCoupons(freshData.coupons || []);
        setReviewAccess(freshData.reviewAccess || { canReview: false, hasReviewed: false });
      },
    })
      .then(({ data }) => applyDetailPayload(data))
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

  const currentProductId = product?._id;
  const liveWatchIds = useMemo(() => {
    const ids = [];
    if (currentProductId) ids.push(String(currentProductId));
    if (Array.isArray(relatedProducts)) {
      relatedProducts.forEach((item) => {
        if (item?._id) ids.push(String(item._id));
      });
    }
    return ids.length > 0 ? ids : null;
  }, [currentProductId, relatedProducts]);

  const refreshLiveProduct = useCallback(() => {
    swrGet(`/products/${idOrSlug}`, undefined, { force: true })
      .then(({ data }) => {
        if (!data?.product) return;
        setUnavailableMessage('');
        setProduct(data.product);
        setRelatedProducts(data.relatedProducts || []);
        setCoupons(data.coupons || []);
        if (data.reviewAccess) {
          setReviewAccess(data.reviewAccess);
        }
        setLoadedIdOrSlug(idOrSlug);
      })
      .catch((err) => {
        if (err.response?.status === 410 || err.response?.status === 404) {
          setProduct(null);
          setUnavailableMessage(
            err.response?.data?.message ||
              'This product is currently not available or has been unlisted from our catalog.'
          );
        }
      });
  }, [idOrSlug]);

  useLiveCatalogRefresh(refreshLiveProduct, { productIds: liveWatchIds });

  // --- Event Handlers ---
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
      if (data.wishlist) dispatch(setUser({ ...user, wishlist: data.wishlist }));
      toast.success(data.message || 'Added to cart');
      if (redirectToCart) navigate('/cart');
    } catch (err) {
      if (err.response?.status === 410 || err.response?.data?.code === 'PRODUCT_UNAVAILABLE') {
        const msg = err.response?.data?.message || 'This product is no longer available';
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

  const isWishlisted =
    Boolean(product?._id) &&
    Array.isArray(user?.wishlist) &&
    user.wishlist.some((item) => {
      const itemId = typeof item === 'string' ? item : item?._id;
      return String(itemId) === String(product._id);
    });

  const handleToggleWishlist = async () => {
    if (!user) {
      toast.error('Please sign in to save items to your wishlist');
      navigate('/login');
      return;
    }
    if (!product?._id || togglingWishlist) return;

    try {
      setTogglingWishlist(true);
      const { data } = await axiosInstance.post('/user/wishlist/toggle', {
        productId: product._id,
      });
      if (data.wishlist) dispatch(setUser({ ...user, wishlist: data.wishlist }));
      setHeartPopping(false);
      requestAnimationFrame(() => {
        setHeartPopping(true);
        setTimeout(() => setHeartPopping(false), 450);
      });
      toast.success(
        data.message || (data.added ? 'Added to wishlist' : 'Removed from wishlist')
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update wishlist');
    } finally {
      setTogglingWishlist(false);
    }
  };

  // --- Derived Gallery Images & Lightbox Listener ---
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
      if (event.key === 'Escape') setIsLightboxOpen(false);
      else if (event.key === 'ArrowLeft' && productImages.length > 1) {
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

  if (loading) {
    return (
      <div className="pdp-page" aria-busy="true" aria-label="Loading product details">
        <TimelessLoader fullPage label="Loading product details..." />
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
      ? activeVariant.isActive === false
        ? 0
        : Number(activeVariant.stock)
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

  const tierDescGroups = Array.isArray(product.tierDescriptions) ? product.tierDescriptions : [];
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

  const handleSelectColor = (colorVal) => {
    setSelectedColor(colorVal);
    setActiveImageIdx(0);
    setIsImageZoomed(false);
    if (uniqueTiers.length > 0) {
      const exactMatch = variants.find((v) => v.color === colorVal && v.tier === selectedTier);
      if (!exactMatch) {
        const compatible = variants.find((v) => v.color === colorVal && v.tier);
        if (compatible?.tier) setSelectedTier(compatible.tier);
      }
    }
  };

  const handleSelectTier = (tierVal) => {
    setSelectedTier(tierVal);
    if (uniqueColors.length > 0) {
      const exactMatch = variants.find((v) => v.tier === tierVal && v.color === selectedColor);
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
    const target = document.getElementById('pdp-details-tabs');
    if (!target) return;
    const stickyHeader = document.querySelector('.user-header, header');
    const headerOffset = stickyHeader ? stickyHeader.getBoundingClientRect().height + 16 : 128;
    const top = target.getBoundingClientRect().top + window.scrollY - headerOffset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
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

  return (
    <div className="pdp-page">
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

      <div className="pdp-top-grid">
        <ProductGalleryPanel
          productName={product.name}
          productImages={productImages}
          safeActiveImageIdx={safeActiveImageIdx}
          activeImageUrl={activeImageUrl}
          discountPct={discountPct}
          isImageZoomed={isImageZoomed}
          setIsImageZoomed={setIsImageZoomed}
          onSelectImage={handleSelectImage}
          onStepImage={handleStepImage}
          onOpenLightbox={() => setIsLightboxOpen(true)}
        />

        <ProductBuyPanel
          product={product}
          avgRatingDisplay={avgRatingDisplay}
          reviewCount={reviewCount}
          onScrollToReviews={handleScrollToReviews}
          isOutOfStock={isOutOfStock}
          displayStock={displayStock}
          displaySalePrice={displaySalePrice}
          displayRegularPrice={displayRegularPrice}
          discountPct={discountPct}
          savingsAmount={savingsAmount}
          coupons={coupons}
          copiedCouponCode={copiedCouponCode}
          onCopyCoupon={handleCopyCoupon}
          uniqueColors={uniqueColors}
          selectedColor={selectedColor}
          colorImageGroups={colorImageGroups}
          onSelectColor={handleSelectColor}
          uniqueTiers={uniqueTiers}
          selectedTier={selectedTier}
          findVariantFor={findVariantFor}
          onSelectTier={handleSelectTier}
          displayMaxOrderQty={displayMaxOrderQty}
          clampedQty={clampedQty}
          maxOrderQty={maxOrderQty}
          setQuantity={setQuantity}
          addingToCart={addingToCart}
          onAddToCart={handleAddToCart}
          togglingWishlist={togglingWishlist}
          isWishlisted={isWishlisted}
          heartPopping={heartPopping}
          onToggleWishlist={handleToggleWishlist}
        />
      </div>

      <ProductSpecsSpotlight
        variant="editorial-monograph"
        surface="blueprint"
        categoryName={product.category?.name || 'AUTONOMOUS HARDWARE'}
        description={displayDescription}
        highlights={product.highlights || []}
        brand={product.brand}
        sku={displaySku}
        selectedColor={selectedColor}
        selectedTier={selectedTier}
      />

      <ProductDetailsTabs
        product={product}
        avgRatingDisplay={avgRatingDisplay}
        canReview={reviewAccess.canReview}
        hasReviewed={reviewAccess.hasReviewed}
        onReviewPublished={refreshLiveProduct}
      />

      <ProductLightboxModal
        isOpen={isLightboxOpen}
        productName={product.name}
        productImages={productImages}
        safeActiveImageIdx={safeActiveImageIdx}
        activeImageUrl={activeImageUrl}
        onClose={() => setIsLightboxOpen(false)}
        onStepImage={handleStepImage}
        onSelectImage={handleSelectImage}
      />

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
