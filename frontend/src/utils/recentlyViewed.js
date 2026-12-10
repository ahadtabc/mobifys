// Utility — Recently Viewed Products Storage

// --- Storage Config ---
const STORAGE_KEY = 'mobifys_recently_viewed';
const MAX_RECENT_PRODUCTS = 10;

// --- Snapshot Sanitizer Helper ---
const sanitizeRecentSnapshot = (product) => {
  if (!product?._id) return null;

  return {
    _id: String(product._id),
    slug: product.slug || '',
    name: product.name || 'Untitled Product',
    images: Array.isArray(product.images) ? product.images.slice(0, 1) : [],
    regularPrice: Number(product.regularPrice) || 0,
    salePrice: Number(product.salePrice) || 0,
    discountPercentage: Number(product.discountPercentage) || 0,
    stock: Number(product.stock ?? 0),
    isFeatured: Boolean(product.isFeatured),
    brand: product.brand || '',
    category: product.category
      ? {
          _id: product.category._id || product.category,
          name: product.category.name || '',
          slug: product.category.slug || '',
        }
      : null,
    ratingsAverage: Number(product.ratingsAverage) || 0,
    ratingsCount: Number(product.ratingsCount) || 0,
    viewedAt: Date.now(),
  };
};

// --- Read, Record & Clear Functions ---
export const getRecentlyViewedProducts = () => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => item && item._id) : [];
  } catch {
    return [];
  }
};

export const recordRecentlyViewedProduct = (product) => {
  const snapshot = sanitizeRecentSnapshot(product);
  if (!snapshot) return [];

  const existing = getRecentlyViewedProducts().filter(
    (item) => String(item._id) !== snapshot._id
  );
  const next = [snapshot, ...existing].slice(0, MAX_RECENT_PRODUCTS);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / private mode errors
  }

  return next;
};

export const clearRecentlyViewedProducts = () => {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
};
