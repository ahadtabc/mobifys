// WishlistPage: display and manage saved wishlist products

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Heart, ShoppingBag, Trash2, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import { setUser } from '@/redux/slices/authSlice';
import { setCartData } from '@/redux/slices/cartSlice';
import { getAvailableProductStock } from '@/utils/productHelpers';
import { useLiveCatalogRefresh } from '@/hooks/useLiveCatalogRefresh';
import '@/styles/pages/user/account/accountShared.css';

// --- State ---
export default function WishlistPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const activeRef = useRef(true);

  const loadWishlist = useCallback(({ silent = false } = {}) => {
    axiosInstance
      .get('/user/wishlist')
      .then(({ data }) => {
        if (activeRef.current) {
          setItems(data.wishlist || []);
        }
      })
      .catch((err) => {
        if (activeRef.current && !silent && !err?.isBlockedLogout) {
          toast.error(err.response?.data?.message || 'Failed to load wishlist');
        }
      })
      .finally(() => {
        if (activeRef.current && !silent) setLoading(false);
      });
  }, []);

  // --- Effects ---
  useEffect(() => {
    activeRef.current = true;
    loadWishlist({ silent: false });

    return () => {
      activeRef.current = false;
    };
  }, [loadWishlist]);

  useLiveCatalogRefresh(() => loadWishlist({ silent: true }));

  // --- Handlers ---
  const handleMoveToCart = async (product) => {
    try {
      setBusyId(product._id);
      const { data } = await axiosInstance.post('/user/cart/add', {
        productId: product._id,
        quantity: 1,
      });
      dispatch(setCartData(data.cart));
      if (data.wishlist) {
        dispatch(setUser({ ...user, wishlist: data.wishlist }));
      }
      setItems((prev) => prev.filter((item) => item._id !== product._id));
      toast.success('Moved to cart and removed from wishlist');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add product to cart');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveWishlist = async (productId) => {
    try {
      setBusyId(productId);
      const { data } = await axiosInstance.post('/user/wishlist/toggle', {
        productId,
      });
      if (data.wishlist) {
        dispatch(setUser({ ...user, wishlist: data.wishlist }));
      }
      setItems((prev) => prev.filter((item) => item._id !== productId));
      toast.success(data.message || 'Removed from wishlist');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove item');
    } finally {
      setBusyId(null);
    }
  };

  // --- Render ---
  return (
    <div className="account-page">
      {/* Header */}
      <div className="account-page-header">
        <div>
          <h1>My Wishlist</h1>
          <p>Saved robotics products â€” moving an item to cart automatically clears it here.</p>
        </div>
      </div>

      {/* Wishlist Items */}
      {loading ? (
        <div className="account-coming-soon-card">
          <TimelessLoader size="md" label="Loading your saved hardware..." />
        </div>
      ) : items.length === 0 ? (
        <div className="account-coming-soon-card">
          <div className="account-coming-soon-icon">
            <Heart size={22} />
          </div>
          <h2>Your wishlist is empty</h2>
          <p>Tap the heart icon on any robot in the catalog to save it here.</p>
          <Link to="/products" className="btn-account-primary">
            Browse Products <ArrowRight size={14} />
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '12px' }}>
          {items.map((product) => {
            const outOfStock = getAvailableProductStock(product) <= 0;
            const isBusy = busyId === product._id;

            return (
              <div
                key={product._id}
                style={{
                  background: '#ffffff',
                  border: '1px solid var(--border-color)',
                  borderRadius: '14px',
                  padding: '14px 16px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0, flex: 1 }}>
                  <Link to={`/products/${product.slug || product._id}`}>
                    <img
                      src={product.images?.[0]}
                      alt={product.name}
                      style={{
                        width: '64px',
                        height: '64px',
                        objectFit: 'contain',
                        borderRadius: '10px',
                        border: '1px solid #f3f4f6',
                        padding: '4px',
                      }}
                    />
                  </Link>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '11px', color: '#9ca3af', fontWeight: 700 }}>
                      {product.category?.name || product.brand || 'ROBOTICS'}
                    </div>
                    <Link
                      to={`/products/${product.slug || product._id}`}
                      style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}
                    >
                      {product.name}
                    </Link>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '4px' }}>
                      <strong style={{ fontSize: '15px', color: '#111827' }}>
                        â‚¹{Number(product.salePrice || 0).toLocaleString('en-IN')}
                      </strong>
                      {product.regularPrice > product.salePrice && (
                        <span style={{ fontSize: '12px', color: '#9ca3af', textDecoration: 'line-through' }}>
                          â‚¹{Number(product.regularPrice).toLocaleString('en-IN')}
                        </span>
                      )}
                      {outOfStock && (
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626' }}>
                          Out of Stock
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    disabled={outOfStock || isBusy}
                    onClick={() => handleMoveToCart(product)}
                    className="btn-account-primary"
                    style={{
                      opacity: outOfStock || isBusy ? 0.55 : 1,
                      cursor: outOfStock || isBusy ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <ShoppingBag size={14} />
                    {outOfStock ? 'Out of Stock' : isBusy ? 'Moving...' : 'Add to Cart'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleRemoveWishlist(product._id)}
                    aria-label="Remove from wishlist"
                    title="Remove from wishlist"
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '10px',
                      border: '1px solid #fecaca',
                      background: '#fef2f2',
                      color: '#dc2626',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
