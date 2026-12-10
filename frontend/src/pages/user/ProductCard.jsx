
// React Component: Product Card (ProductCard)

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import toast from 'react-hot-toast';

import api from '../../api/axiosInstance';
import { setCartData } from '../../redux/slices/cartSlice';
import { setUser } from '../../redux/slices/authSlice';

import './ProductCard.css';

export default function ProductCard({
  product,
  viewMode = 'grid',
  onAddToCart,
  addingId = null,
}) {
  // --- Component State & Hooks ---
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [isAdding, setIsAdding] = useState(false);

  const user = useSelector((state) => state.auth.user);
  const isAuthenticated = Boolean(user);

  // --- Derived Display Values ---
  const isOutOfStock = (product.stock ?? 0) <= 0;

  const isCurrentlyAdding = addingId === product._id || isAdding;

  const discountPct =
    product.discountPercentage ||
    (product.regularPrice > product.salePrice
      ? Math.round(
          ((product.regularPrice - product.salePrice) /
            product.regularPrice) *
            100
        )
      : 0);

  const badgeText = isOutOfStock
    ? 'OUT OF STOCK'
    : product.isFeatured
      ? 'FEATURED'
      : discountPct >= 15
        ? `${discountPct}% OFF`
        : product.category?.name || '';

  const specsSummary =
    product.highlights?.length > 0
      ? product.highlights.slice(0, 3).join(' • ')
      : product.description || 'Autonomous hardware system';

  // --- Event Handlers (Clicks / Submits) ---
  // Default Add to Cart handler
  const handleAddToCart = async () => {
    // If a custom handler is provided, use it.
    if (onAddToCart) {
      onAddToCart(product);
      return;
    }

    // Redirect unauthenticated users to login.
    if (!isAuthenticated) {
      toast('Please login to add products to your cart.');
      navigate('/login');
      return;
    }

    if (isOutOfStock || isAdding) return;

    try {
      setIsAdding(true);

      const { data } = await api.post('/user/cart/add', {
        productId: product._id,
        quantity: 1,
      });

      // Update Redux cart.
      if (data.cart) {
        dispatch(setCartData(data.cart));
      }

      // Update Redux wishlist if returned by backend.
      if (data.user?.wishlist) {
        dispatch(
          setUser({
            ...user,
            wishlist: data.user.wishlist,
          })
        );
      }

      toast.success(data.message || 'Product added to cart successfully!');
    } catch (error) {
      const status = error.response?.status;

      if (status === 401) {
        toast('Please login to continue.');
        navigate('/login');
        return;
      }

      toast.error(
        error.response?.data?.message ||
          'Unable to add product to cart. Please try again.'
      );
    } finally {
      setIsAdding(false);
    }
  };

  // --- UI Render (JSX) ---
  return (
    <article
      className={`store-product-card ${
        viewMode === 'list' ? 'is-list-view' : ''
      }`}
    >
      <div className="product-card-media">
        {badgeText && (
          <span
            className={`product-card-badge ${
              isOutOfStock ? 'out-of-stock' : ''
            }`}
          >
            {badgeText}
          </span>
        )}

        {/* Wishlist Heart Button */}
        <button
          type="button"
          className="product-card-wish-btn"
          aria-label={`Add ${product.name} to wishlist`}
          title="Save to Wishlist"
        >
          <Heart size={14} />
        </button>

        <Link
          to={`/products/${product.slug || product._id}`}
          style={{ width: '100%', height: '100%' }}
        >
          <img
            src={product.images?.[0] || ''}
            alt={product.name}
            loading="lazy"
          />
        </Link>
      </div>

      <div className="product-card-body">
        <div className="product-card-meta-row">
          <span className="product-card-brand">
            {product.brand || product.category?.name || 'MOBIFYS'}
          </span>

          <span className="product-card-rating">
            <Star size={12} fill="#f59e0b" color="#f59e0b" />
            {(product.ratingsAverage || 4.8).toFixed(1)}
            <span>({product.ratingsCount || 0})</span>
          </span>
        </div>

        <Link
          to={`/products/${product.slug || product._id}`}
          className="product-card-title"
        >
          {product.name}
        </Link>

        <p className="product-card-specs">{specsSummary}</p>

        <div className="product-card-price-row">
          <span className="product-card-sale">
            ₹{Number(product.salePrice || 0).toLocaleString('en-IN')}
          </span>

          {product.regularPrice > product.salePrice && (
            <span className="product-card-mrp">
              ₹{Number(product.regularPrice).toLocaleString('en-IN')}
            </span>
          )}

          {discountPct > 0 && (
            <span className="product-card-off">
              {discountPct}% OFF
            </span>
          )}
        </div>

        {/* Add to Cart CTA */}
        <button
          type="button"
          className="btn-card-add-cart"
          disabled={isOutOfStock || isCurrentlyAdding}
          onClick={handleAddToCart}
        >
          <ShoppingBag size={14} />

          {isOutOfStock
            ? 'Out of Stock'
            : isCurrentlyAdding
              ? 'Adding...'
              : 'Add to Cart'}
        </button>
      </div>
    </article>
  );
}
