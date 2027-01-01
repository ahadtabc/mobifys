// ProductCard.jsx â€” React Component (Catalog)

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Heart, ShoppingBag, Sparkles, Star } from 'lucide-react';
import toast from 'react-hot-toast';

import axiosInstance from '@/api/axiosInstance';
import { setUser } from '@/redux/slices/authSlice';
import { setCartData } from '@/redux/slices/cartSlice';
import { prefetchProduct } from '@/utils/prefetch';
import { getAvailableProductStock } from '@/utils/productHelpers';

import '@/styles/components/user/catalog/ProductCard.css';

const ProductCard = ({
  product,
  viewMode = 'grid',
  onAddToCart,
  addingId,
}) => {
  // --- Component State & Hooks ---
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { user } = useSelector((state) => state.auth);

  const [localAdding, setLocalAdding] = useState(false);
  const [togglingWishlist, setTogglingWishlist] = useState(false);

  if (!product) return null;

  // --- Derived Product Data & Helpers ---
  const {
    _id,
    name,
    slug,
    images,
    image,
    regularPrice,
    salePrice,
    price,
    discountPercentage,
    stock,
    quantity,
    isOutOfStock,
    isFeatured,
    category,
    brand,
    ratingsAverage,
    ratingsCount,
  } = product;

  const productImage =
    images?.[0]?.url ||
    images?.[0] ||
    image?.url ||
    image ||
    '/images/product-placeholder.png';

  const productPrice = Number(salePrice ?? price ?? 0);
  const originalPrice = Number(regularPrice ?? price ?? 0);
  const discountPct =
    discountPercentage ||
    (originalPrice > productPrice && originalPrice > 0
      ? Math.round(((originalPrice - productPrice) / originalPrice) * 100)
      : 0);

  const brandLabel = typeof brand === 'string' ? brand : brand?.name;
  const availableStock = getAvailableProductStock(product) ?? stock ?? quantity ?? 0;
  const outOfStock = isOutOfStock === true || availableStock <= 0;

  const reviewCount = Number(ratingsCount || 0);
  const avgRating = reviewCount > 0 ? Number(ratingsAverage || 0) : 0;
  const filledStars = Math.round(avgRating);

  // --- Event Handlers (Clicks / Submits) ---
  const handleCardAdd = async () => {
    if (onAddToCart) {
      return onAddToCart(product);
    }

    if (!user) {
      toast.error('Please sign in to add items to your cart');
      navigate('/login');
      return;
    }

    try {
      setLocalAdding(true);

      const { data } = await axiosInstance.post('/user/cart/add', {
        productId: product._id,
        quantity: 1,
      });

      dispatch(setCartData(data.cart));

      if (data.wishlist) {
        dispatch(
          setUser({
            ...user,
            wishlist: data.wishlist,
          })
        );
      }

      toast.success(data.message || 'Added to cart');
    } catch (err) {
      if (
        err.response?.status === 410 ||
        err.response?.data?.code === 'PRODUCT_UNAVAILABLE'
      ) {
        toast.error('This product is currently unavailable or unlisted');
        navigate('/products');
        return;
      }
      toast.error(err.response?.data?.message || 'Could not add to cart');
    } finally {
      setLocalAdding(false);
    }
  };

  const isAdding = addingId === product._id || localAdding;

  const isWishlisted =
    Array.isArray(user?.wishlist) &&
    user.wishlist.some((item) => {
      const itemId = typeof item === 'string' ? item : item?._id;
      return String(itemId) === String(_id);
    });

  const handleToggleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      toast.error('Please sign in to save items to your wishlist');
      navigate('/login');
      return;
    }

    if (togglingWishlist) return;

    try {
      setTogglingWishlist(true);
      const { data } = await axiosInstance.post('/user/wishlist/toggle', {
        productId: _id,
      });

      if (data.wishlist) {
        dispatch(
          setUser({
            ...user,
            wishlist: data.wishlist,
          })
        );
      }

      toast.success(
        data.message ||
          (data.added ? 'Added to wishlist' : 'Removed from wishlist')
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update wishlist');
    } finally {
      setTogglingWishlist(false);
    }
  };

  // --- UI Render (JSX) ---
  return (
    <article
      className={`product-card ${viewMode === 'list' ? 'is-list-view' : ''}`}
      onMouseEnter={() => prefetchProduct(slug || _id, productImage)}
      onFocus={() => prefetchProduct(slug || _id, productImage)}
    >
      {/* Studio Image Stage */}
      <div className="product-card-image-wrapper">
        {(isFeatured || outOfStock || discountPct > 0) && (
          <div className="product-card-corner-badges">
            {isFeatured && (
              <span className="product-card-corner-badge featured">
                <Sparkles size={10} aria-hidden="true" />
                Featured
              </span>
            )}
            {outOfStock ? (
              <span className="product-card-corner-badge out">Out of Stock</span>
            ) : discountPct > 0 ? (
              <span className="product-card-corner-badge sale">{discountPct}% OFF</span>
            ) : null}
          </div>
        )}

        {/* Wishlist heart toggle button */}
        <button
          type="button"
          className={`product-card-wish-btn ${isWishlisted ? 'active' : ''}`}
          onClick={handleToggleWishlist}
          disabled={togglingWishlist}
          aria-label={
            isWishlisted
              ? `Remove ${name || 'product'} from wishlist`
              : `Add ${name || 'product'} to wishlist`
          }
          aria-pressed={isWishlisted}
          title={isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
        >
          <Heart
            size={15}
            fill={isWishlisted ? '#ef4444' : 'none'}
            color={isWishlisted ? '#ef4444' : 'currentColor'}
          />
        </button>

        <Link
          to={`/products/${slug || _id}`}
          className="product-card-image-link"
        >
          <img
            src={productImage}
            alt={name || 'Product'}
            width={800}
            height={800}
            className="product-card-image"
            loading="lazy"
            decoding="async"
          />
        </Link>
      </div>

      {/* Product Information */}
      <div className="product-card-content">
        {/* Category and brand label row */}
        {(category?.name || brandLabel) && (
          <div className="product-card-eyebrow">
            {category?.name ? (
              <span className="product-card-category">{category.name}</span>
            ) : (
              <span />
            )}
            {brandLabel && (
              <span className="product-card-brand">{brandLabel}</span>
            )}
          </div>
        )}

        <Link
          to={`/products/${slug || _id}`}
          className="product-card-title-link"
        >
          <h3 className="product-card-title">
            {name || 'Untitled Product'}
          </h3>
        </Link>

        {/* Review Stars */}
        <div
          className="product-card-rating"
          aria-label={`Rated ${avgRating.toFixed(1)} out of 5 based on ${reviewCount} reviews`}
        >
          <div className="product-card-stars" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((starIdx) => (
              <Star
                key={starIdx}
                size={12}
                fill={starIdx <= filledStars ? '#f59e0b' : 'none'}
                color={starIdx <= filledStars ? '#f59e0b' : '#d1d5db'}
              />
            ))}
          </div>
          <span className="product-card-rating-score">{avgRating.toFixed(1)}</span>
          <span className="product-card-rating-count">({reviewCount})</span>
        </div>

        {/* Price + Action */}
        <div className="product-card-footer">
          <div className="product-card-price-wrapper">
            <span className="product-card-price">
              â‚¹{productPrice.toLocaleString('en-IN')}
            </span>

            {originalPrice > productPrice && (
              <span className="product-card-original-price">
                â‚¹{originalPrice.toLocaleString('en-IN')}
              </span>
            )}
          </div>

          <button
            type="button"
            className="btn-card-add-cart"
            disabled={outOfStock || isAdding}
            onClick={handleCardAdd}
          >
            <ShoppingBag size={14} />
            <span>
              {outOfStock
                ? 'Out of Stock'
                : isAdding
                  ? 'Adding...'
                  : 'Add to Cart'}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
};

export default ProductCard;
