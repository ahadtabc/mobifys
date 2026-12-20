// Route, API, and Image Prefetcher: warm navigation targets on hover and browser idle

import { swrGet } from './apiCache';

const prefetchedChunks = new Set();
const prefetchedProducts = new Set();
const prefetchedCatalogKeys = new Set();
const prefetchedImages = new Set();

export const resetPrefetchCaches = () => {
  prefetchedProducts.clear();
  prefetchedCatalogKeys.clear();
};

const ROUTE_CHUNK_LOADERS = {
  catalog: () => import('@/pages/user/catalog/ProductListingPage'),
  product: () => import('@/pages/user/catalog/ProductDetailsPage'),
  cart: () => import('@/pages/user/cart/CartPage'),
  checkout: () => import('@/pages/user/cart/CheckoutPage'),
  wishlist: () => import('@/pages/user/account/WishlistPage'),
  orders: () => import('@/pages/user/account/OrderPage'),
};

// --- Image Preloader ---
export const preloadImageUrl = (src) => {
  if (!src || typeof Image === 'undefined' || prefetchedImages.has(src)) return;
  prefetchedImages.add(src);
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
};

// --- Route Bundle Prefetcher ---
export const prefetchRouteChunk = (routeKey) => {
  const loader = ROUTE_CHUNK_LOADERS[routeKey];
  if (!loader || prefetchedChunks.has(routeKey)) return;
  prefetchedChunks.add(routeKey);
  loader().catch(() => {
    prefetchedChunks.delete(routeKey);
  });
};

// --- Product Hover / Focus Prefetcher ---
export const prefetchProduct = (idOrSlug, primaryImageUrl = '') => {
  prefetchRouteChunk('product');
  if (primaryImageUrl) {
    preloadImageUrl(primaryImageUrl);
  }

  const cleanKey = String(idOrSlug || '').trim();
  if (!cleanKey || prefetchedProducts.has(cleanKey)) return;
  prefetchedProducts.add(cleanKey);

  swrGet(`/products/${cleanKey}`, undefined, { ttlMs: 25000 }).catch(() => {
    prefetchedProducts.delete(cleanKey);
  });
};

// --- Category / Catalog Prefetcher ---
export const prefetchCatalog = (categorySlug = '', imageUrl = '') => {
  prefetchRouteChunk('catalog');
  if (imageUrl) preloadImageUrl(imageUrl);

  swrGet('/products/filters', undefined, { ttlMs: 60000 }).catch(() => {});

  const cacheKey = String(categorySlug || 'all').trim().toLowerCase();
  if (prefetchedCatalogKeys.has(cacheKey)) return;
  prefetchedCatalogKeys.add(cacheKey);

  swrGet(
    '/products',
    {
      params: {
        category: categorySlug || undefined,
        sort: 'featured',
        page: 1,
        limit: 12,
      },
    },
    { ttlMs: 25000 }
  ).catch(() => {
    prefetchedCatalogKeys.delete(cacheKey);
  });
};

// --- Idle Storefront Warmup ---
let idleWarmupScheduled = false;

export const scheduleStorefrontIdleWarmup = () => {
  if (idleWarmupScheduled || typeof window === 'undefined') return;
  idleWarmupScheduled = true;

  const runWarmup = () => {
    prefetchRouteChunk('catalog');
    prefetchRouteChunk('product');
    swrGet('/products/filters', undefined, { ttlMs: 60000 }).catch(() => {});
  };

  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(runWarmup, { timeout: 2200 });
  } else {
    window.setTimeout(runWarmup, 1100);
  }
};
