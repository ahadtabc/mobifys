// Renders the main storefront home page with a hero carousel, category cards,

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import {
  ArrowRight,
  Bot,
  Sparkles,
  ShieldCheck,
  Cpu,
  ShoppingCart,
  PackageSearch,
  Clock,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { setCartData } from '@/redux/slices/cartSlice';
import { setUser } from '@/redux/slices/authSlice';
import api from '@/api/axiosInstance';
import HeroCarousel from '@/components/user/home/HeroCarousel';
import DealOfTheDayBanner from '@/components/user/home/DealOfTheDayBanner';
import ProductCard from '@/components/user/catalog/ProductCard';
import TimelessLoader from '@/components/common/TimelessLoader';
import {
  clearRecentlyViewedProducts,
  getRecentlyViewedProducts,
} from '@/utils/recentlyViewed';
import { readCachedApi, swrGet } from '@/utils/apiCache';
import {
  prefetchCatalog,
  scheduleStorefrontIdleWarmup,
} from '@/utils/prefetch';
import { useLiveCatalogRefresh } from '@/hooks/useLiveCatalogRefresh';

import '@/styles/pages/user/catalog/HomePage.css';

// --- Constants & Response Helpers ---
const categoryIcons = [Bot, Sparkles, Cpu, ShieldCheck];

const getCategoryId = (category) =>
  category?._id || category?.id || category?.slug;

const getCategoryName = (category) =>
  category?.name || category?.title || 'Category';

const getCategorySlug = (category) =>
  category?.slug || category?.name || category?.title;

const getProducts = (response) => {
  const data = response?.data;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.products)) return data.products;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.products)) return data.data.products;

  return [];
};

const getCategories = (response) => {
  const data = response?.data;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.categories)) return data.categories;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.categories)) return data.data.categories;

  return [];
};

export default function HomePage() {
  // --- Component State & Hooks ---
  const dispatch = useDispatch();

  const { user } = useSelector((state) => state.auth);

  const [categories, setCategories] = useState(() => {
    const cached = readCachedApi('/user/categories');
    return cached ? getCategories({ data: cached }) : [];
  });
  const [products, setProducts] = useState(() => {
    const cached = readCachedApi('/products', { params: { limit: 10 } });
    return cached ? getProducts({ data: cached }) : [];
  });
  const [deals, setDeals] = useState(() => {
    const cached = readCachedApi('/user/deals');
    return Array.isArray(cached?.deals) ? cached.deals : [];
  });
  const [recentProducts, setRecentProducts] = useState(() =>
    getRecentlyViewedProducts().slice(0, 5)
  );
  const [failedImages, setFailedImages] = useState({});

  const [loadingCategories, setLoadingCategories] = useState(
    () => !readCachedApi('/user/categories')
  );
  const [loadingProducts, setLoadingProducts] = useState(
    () => !readCachedApi('/products', { params: { limit: 10 } })
  );

  const isMountedRef = useRef(true);

  const loadHomeData = useCallback(({ force = false } = {}) => {
    swrGet('/user/categories', undefined, {
      ttlMs: 45000,
      force,
      onRevalidate: (freshData) => {
        if (isMountedRef.current) setCategories(getCategories({ data: freshData }));
      },
    })
      .then(({ data }) => {
        if (isMountedRef.current) {
          setCategories(getCategories({ data }));
        }
      })
      .catch((error) => {
        console.error('Failed to fetch categories:', error);
      })
      .finally(() => {
        if (isMountedRef.current) {
          setLoadingCategories(false);
        }
      });

    swrGet(
      '/products',
      { params: { limit: 10 } },
      {
        ttlMs: 25000,
        force,
        onRevalidate: (freshData) => {
          if (isMountedRef.current) setProducts(getProducts({ data: freshData }));
        },
      }
    )
      .then(({ data }) => {
        if (isMountedRef.current) {
          setProducts(getProducts({ data }));
        }
      })
      .catch((error) => {
        console.error('Failed to fetch products:', error);
      })
      .finally(() => {
        if (isMountedRef.current) {
          setLoadingProducts(false);
        }
      });

    swrGet('/user/deals', undefined, {
      ttlMs: 25000,
      force,
      onRevalidate: (freshData) => {
        if (isMountedRef.current && Array.isArray(freshData?.deals)) {
          setDeals(freshData.deals);
        }
      },
    })
      .then(({ data }) => {
        if (isMountedRef.current && Array.isArray(data?.deals)) {
          setDeals(data.deals);
        }
      })
      .catch(() => {
        if (isMountedRef.current && !force) setDeals([]);
      });

    const storedRecent = getRecentlyViewedProducts().slice(0, 5);
    if (storedRecent.length > 0) {
      const orderedIds = storedRecent.map((item) => String(item._id));
      swrGet(
        '/products',
        { params: { ids: orderedIds.join(','), limit: orderedIds.length } },
        { ttlMs: 30000, force }
      )
        .then(({ data }) => {
          if (!isMountedRef.current) return;
          const liveList = getProducts({ data });
          const liveMap = new Map(liveList.map((item) => [String(item._id), item]));
          const orderedLive = orderedIds
            .map((id) => liveMap.get(id))
            .filter(Boolean);
          setRecentProducts(orderedLive);
        })
        .catch(() => {
          // Keep cached snapshots on transient network error
        });
    }
  }, []);

  // --- Load Data on Mount (useEffect) ---
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    isMountedRef.current = true;
    loadHomeData({ force: false });
    scheduleStorefrontIdleWarmup();

    return () => {
      isMountedRef.current = false;
    };
  }, [loadHomeData]);

  useLiveCatalogRefresh(() => loadHomeData({ force: true }));

  // --- Event Handlers (Clicks / Submits) ---
  const handleAddToCart = async (product) => {
    if (!user?._id) {
      toast('Please login to add products to your cart.');
      return;
    }

    try {
      const response = await api.post('/user/cart/add', {
        productId: product._id,
        quantity: 1,
      });

      const cart = response?.data?.cart;

      if (cart) {
        dispatch(setCartData(cart));
      }

      if (response?.data?.wishlist) {
        dispatch(setUser({ ...user, wishlist: response.data.wishlist }));
      }

      toast.success('Product added to cart!');
    } catch (error) {
      console.error('Add to cart error:', error);

      toast.error(
        error?.response?.data?.message ||
          'Unable to add product to cart.'
      );
    }
  };

  // Interactive 3D tilt & parallax on category cards (mouse pointer only).
  const handleCategoryPointerMove = (event) => {
    if (event.pointerType && event.pointerType !== 'mouse') return;

    const card = event.currentTarget;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
    const y = Math.min(Math.max((event.clientY - rect.top) / rect.height, 0), 1);

    const rotateY = (x - 0.5) * 16;
    const rotateX = (0.5 - y) * 16;
    const shiftX = (x - 0.5) * 10;
    const shiftY = (y - 0.5) * 10;

    card.classList.add('is-tilting');
    card.style.setProperty('--rx', `${rotateX.toFixed(2)}deg`);
    card.style.setProperty('--ry', `${rotateY.toFixed(2)}deg`);
    card.style.setProperty('--tx', `${shiftX.toFixed(2)}px`);
    card.style.setProperty('--ty', `${shiftY.toFixed(2)}px`);
    card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  };

  const handleCategoryPointerLeave = (event) => {
    const card = event.currentTarget;
    card.classList.remove('is-tilting');
    card.style.removeProperty('--rx');
    card.style.removeProperty('--ry');
    card.style.removeProperty('--tx');
    card.style.removeProperty('--ty');
    card.style.removeProperty('--mx');
    card.style.removeProperty('--my');
  };

  const handleClearRecent = () => {
    clearRecentlyViewedProducts();
    setRecentProducts([]);
    toast.success('Recently viewed history cleared');
  };

  // --- UI Render (JSX) ---
  return (
    <div className="home-container">
      {/* Top promotional slider */}
      <HeroCarousel />

      {/* Categories Section */}
      <section className="home-section home-categories-section">
        <div className="section-header section-header-centered">
          <div>
            <h2>Categories</h2>
            <p>Discover robots for every purpose.</p>
          </div>
        </div>

        {loadingCategories ? (
          <div
            aria-busy="true"
            aria-label="Loading categories"
            style={{ padding: '42px 16px', display: 'flex', justifyContent: 'center' }}
          >
            <TimelessLoader size="md" label="Loading categories..." />
          </div>
        ) : categories.length > 0 ? (
          <div className="categories-grid">
            {categories.map((category, index) => {
              const Icon = categoryIcons[index % categoryIcons.length];

              const categoryId = getCategoryId(category) || index;
              const categorySlug = getCategorySlug(category);
              const categoryName = getCategoryName(category);
              const showImage = Boolean(category?.image) && !failedImages[categoryId];

              return (
                <Link
                  to={`/products?category=${encodeURIComponent(categorySlug)}`}
                  key={categoryId}
                  className="category-card"
                  onMouseEnter={() => prefetchCatalog(categorySlug, category?.image)}
                  onFocus={() => prefetchCatalog(categorySlug, category?.image)}
                  onPointerMove={handleCategoryPointerMove}
                  onPointerLeave={handleCategoryPointerLeave}
                  onBlur={handleCategoryPointerLeave}
                >
                  <span className="category-card-sheen" aria-hidden="true" />
                  {showImage ? (
                    <div className="category-image-wrapper">
                      <img
                        src={category.image}
                        alt={categoryName}
                        className="category-image"
                        loading={index < 4 ? 'eager' : 'lazy'}
                        decoding="async"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [categoryId]: true,
                          }))
                        }
                      />
                    </div>
                  ) : (
                    <div className="category-icon">
                      <Icon size={25} />
                    </div>
                  )}

                  <h3>{categoryName}</h3>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="home-empty">
            <PackageSearch size={28} />
            <p>No categories available right now.</p>
          </div>
        )}
      </section>

      {/* Deal of the Day Banner (Variant 01) */}
      {deals.length > 0 && <DealOfTheDayBanner deals={deals} />}

      {/* Products Section */}
      <section className="home-section">
        <div className="section-header">
          <div>
            <h2>Featured Robotics Fleet</h2>
            <p>Check out our latest robotics products.</p>
          </div>

          <Link
            to="/products"
            className="section-link"
            onMouseEnter={() => prefetchCatalog('')}
          >
            View All
            <ArrowRight size={15} />
          </Link>
        </div>

        {loadingProducts ? (
          <div
            aria-busy="true"
            aria-label="Loading featured products"
            style={{ padding: '48px 16px', display: 'flex', justifyContent: 'center' }}
          >
            <TimelessLoader size="md" label="Loading featured products..." />
          </div>
        ) : products.length > 0 ? (
          <div className="products-grid">
            {products.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                onAddToCart={() => handleAddToCart(product)}
              />
            ))}
          </div>
        ) : (
          <div className="home-empty">
            <ShoppingCart size={28} />
            <p>No products available right now.</p>
            <Link to="/products" className="empty-shop-link">
              Browse Products
            </Link>
          </div>
        )}
      </section>

      {/* Recently Viewed Products Section */}
      {recentProducts.length > 0 && (
        <section className="home-section home-recent-section">
          <div className="section-header">
            <div>
              <h2 className="recent-heading">
                <Clock size={20} className="recent-heading-icon" aria-hidden="true" />
                <span>Recently Viewed</span>
              </h2>
              <p>Pick up right where you left off.</p>
            </div>

            <div className="section-header-actions">
              <button
                type="button"
                onClick={handleClearRecent}
                className="btn-clear-recent"
              >
                <X size={13} />
                Clear History
              </button>
              <Link to="/products" className="section-link">
                Browse All
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>

          <div className="products-grid">
            {recentProducts.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                onAddToCart={() => handleAddToCart(product)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
