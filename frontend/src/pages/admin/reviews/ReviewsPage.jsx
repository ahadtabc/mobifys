// AdminReviewsPage: admin product reviews moderation and filtering dashboard

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  X,
  RotateCcw,
  Star,
  Trash2,
  Eye,
  ChevronLeft,
  ChevronRight,
  MessageSquareText,
  ThumbsUp,
  AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import MobifysSelect from '@/components/common/MobifysSelect';
import PageLimitInput from '@/components/common/PageLimitInput';
import '@/styles/adminConfirmModal.css';
import '@/styles/adminList.css';
import './ReviewsPage.css';

// --- Helpers ---
const RATING_OPTIONS = [
  { value: 'all', label: 'All Ratings' },
  { value: '5', label: '5 Stars' },
  { value: '4', label: '4 Stars' },
  { value: '3', label: '3 Stars' },
  { value: '2', label: '2 Stars' },
  { value: '1', label: '1 Star' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'highest', label: 'Highest Rating' },
  { value: 'lowest', label: 'Lowest Rating' },
];

const renderStars = (rating = 0) => (
  <span className="reviews-stars-wrap" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        size={13}
        fill={star <= rating ? '#f59e0b' : 'none'}
        color={star <= rating ? '#f59e0b' : '#cbd5e1'}
      />
    ))}
  </span>
);

const formatReviewDate = (isoDate) => {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export default function AdminReviewsPage() {
  // --- State ---
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({
    totalReviews: 0,
    averageRating: 0,
    fiveStarCount: 0,
    lowRatingCount: 0,
  });
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [productFilter, setProductFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalReviews: 0,
    showingFrom: 0,
    showingTo: 0,
  });

  const [loading, setLoading] = useState(true);
  const [activeReview, setActiveReview] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // --- Effects ---
  useEffect(() => {
    let active = true;
    Promise.all([
      axiosInstance.get('/admin/categories', { params: { page: 1, limit: 100 } }),
      axiosInstance.get('/admin/products', { params: { page: 1, limit: 100 } }),
    ])
      .then(([catRes, prodRes]) => {
        if (!active) return;
        setCategories(catRes.data?.categories || []);
        setProducts(prodRes.data?.products || []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const fetchReviews = useCallback(async () => {
    const { data } = await axiosInstance.get('/admin/reviews', {
      params: {
        search: appliedSearch,
        category: categoryFilter,
        productId: productFilter,
        rating: ratingFilter,
        sort: sortBy,
        page,
        limit,
      },
    });
    return data;
  }, [appliedSearch, categoryFilter, productFilter, ratingFilter, sortBy, page, limit]);

  useEffect(() => {
    let active = true;
    fetchReviews()
      .then((data) => {
        if (!active) return;
        setReviews(data.reviews || []);
        if (data.stats) setStats(data.stats);
        if (data.pagination) setPagination(data.pagination);
      })
      .catch((err) => {
        if (active) toast.error(err.response?.data?.message || 'Failed to load reviews');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchReviews]);

  const reloadReviews = async () => {
    try {
      setLoading(true);
      const data = await fetchReviews();
      setReviews(data.reviews || []);
      if (data.stats) setStats(data.stats);
      if (data.pagination) setPagination(data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to refresh reviews');
    } finally {
      setLoading(false);
    }
  };

  const categoryOptions = useMemo(
    () => [
      { value: 'all', label: 'All Categories' },
      ...categories.map((cat) => ({ value: String(cat._id), label: cat.name })),
    ],
    [categories]
  );

  const visibleProductsForDropdown = useMemo(() => {
    if (categoryFilter === 'all') return products;
    return products.filter(
      (prod) => String(prod.category?._id || prod.category || '') === categoryFilter
    );
  }, [products, categoryFilter]);

  const productOptions = useMemo(
    () => [
      { value: 'all', label: 'All Products' },
      ...visibleProductsForDropdown.map((prod) => ({
        value: String(prod._id),
        label: prod.name,
      })),
    ],
    [visibleProductsForDropdown]
  );

  // --- Handlers ---
  const handleCategoryChange = (nextCategory) => {
    setCategoryFilter(nextCategory);
    setPage(1);
    if (nextCategory !== 'all' && productFilter !== 'all') {
      const stillMatches = products.some(
        (prod) =>
          String(prod._id) === productFilter &&
          String(prod.category?._id || prod.category || '') === nextCategory
      );
      if (!stillMatches) {
        setProductFilter('all');
      }
    }
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setCategoryFilter('all');
    setProductFilter('all');
    setRatingFilter('all');
    setSortBy('newest');
    setPage(1);
  };

  const handleDeleteReview = async () => {
    if (!deleteTarget?.product?._id || !deleteTarget?._id) return;
    try {
      setDeleting(true);
      const { data } = await axiosInstance.delete(
        `/admin/reviews/${deleteTarget.product._id}/${deleteTarget._id}`
      );
      toast.success(data.message || 'Review deleted');
      setDeleteTarget(null);
      if (activeReview?._id === deleteTarget._id) {
        setActiveReview(null);
      }
      await reloadReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete review');
    } finally {
      setDeleting(false);
    }
  };

  // --- Render ---
  return (
    <div className="categories-page">
      {/* Header */}
      <div className="categories-header-row">
        <div>
          <h1>Product Reviews</h1>
          <p>
            Inspect customer feedback across products, filter by category or specific product, and
            moderate reviews
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="reviews-stats-grid">
        <div className="reviews-stat-card">
          <div className="reviews-stat-copy">
            <span className="reviews-stat-label">Matching Reviews</span>
            <div className="reviews-stat-value">{stats.totalReviews}</div>
          </div>
          <div className="reviews-stat-icon is-orange">
            <MessageSquareText size={19} />
          </div>
        </div>
        <div className="reviews-stat-card">
          <div className="reviews-stat-copy">
            <span className="reviews-stat-label">Average Rating</span>
            <div className="reviews-stat-value">
              {stats.averageRating ? stats.averageRating.toFixed(1) : '0.0'} ★
            </div>
          </div>
          <div className="reviews-stat-icon is-amber">
            <Star size={19} fill="#d97706" />
          </div>
        </div>
        <div className="reviews-stat-card">
          <div className="reviews-stat-copy">
            <span className="reviews-stat-label">5-Star Reviews</span>
            <div className="reviews-stat-value">{stats.fiveStarCount}</div>
          </div>
          <div className="reviews-stat-icon is-green">
            <ThumbsUp size={19} />
          </div>
        </div>
        <div className="reviews-stat-card">
          <div className="reviews-stat-copy">
            <span className="reviews-stat-label">Low Ratings (1–2 ★)</span>
            <div className="reviews-stat-value">{stats.lowRatingCount}</div>
          </div>
          <div className="reviews-stat-icon is-rose">
            <AlertTriangle size={19} />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="reviews-toolbar">
        <div className="reviews-search-row">
          <div className="categories-search-group">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setAppliedSearch(searchInput.trim());
              }}
              className="categories-search-box"
            >
              <Search className="categories-search-icon" size={16} />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by reviewer, comment, product name, or SKU..."
                className="categories-search-input"
              />
              {(searchInput || appliedSearch) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                    setPage(1);
                  }}
                  title="Clear search"
                  className="categories-clear-btn"
                >
                  <X size={14} />
                </button>
              )}
            </form>
            <button
              type="button"
              onClick={() => {
                setPage(1);
                setAppliedSearch(searchInput.trim());
              }}
              className="btn-search-submit"
            >
              Search
            </button>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="btn-reset-filters"
            title="Reset all filters"
          >
            <RotateCcw size={14} /> Reset Filters
          </button>
        </div>

        <div className="reviews-filters-grid">
          <div className="reviews-filter-field">
            <span className="reviews-filter-label">Category</span>
            <MobifysSelect
              id="review-category-filter"
              variant="field"
              value={categoryFilter}
              onChange={handleCategoryChange}
              options={categoryOptions}
            />
          </div>
          <div className="reviews-filter-field">
            <span className="reviews-filter-label">Specific Product</span>
            <MobifysSelect
              id="review-product-filter"
              variant="field"
              value={productFilter}
              onChange={(val) => {
                setProductFilter(val);
                setPage(1);
              }}
              options={productOptions}
            />
          </div>
          <div className="reviews-filter-field">
            <span className="reviews-filter-label">Rating</span>
            <MobifysSelect
              id="review-rating-filter"
              variant="field"
              value={ratingFilter}
              onChange={(val) => {
                setRatingFilter(val);
                setPage(1);
              }}
              options={RATING_OPTIONS}
            />
          </div>
          <div className="reviews-filter-field">
            <span className="reviews-filter-label">Sort By</span>
            <MobifysSelect
              id="review-sort-filter"
              variant="field"
              value={sortBy}
              onChange={(val) => {
                setSortBy(val);
                setPage(1);
              }}
              options={SORT_OPTIONS}
            />
          </div>
        </div>
      </div>

      {/* Reviews Table */}
      <div className="categories-table-card">
        <div className="categories-table-scroll">
          <table className="categories-table">
            <thead>
              <tr>
                <th>Product &amp; Category</th>
                <th>Customer</th>
                <th>Rating</th>
                <th>Review Comment</th>
                <th>Date</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    Loading reviews...
                  </td>
                </tr>
              ) : reviews.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    No reviews match the selected filters.
                  </td>
                </tr>
              ) : (
                reviews.map((rev) => (
                  <tr key={`${rev.product?._id}-${rev._id}`}>
                    <td>
                      <div className="reviews-product-cell">
                        {rev.product?.image && (
                          <img
                            src={rev.product.image}
                            alt={rev.product.name}
                            className="reviews-product-thumb"
                          />
                        )}
                        <div>
                          <Link
                            to={`/admin/products/edit/${rev.product?._id}`}
                            className="reviews-product-name"
                          >
                            {rev.product?.name || 'Unknown Product'}
                          </Link>
                          <div className="reviews-product-meta">
                            {rev.category?.name && (
                              <span className="reviews-cat-pill">{rev.category.name}</span>
                            )}
                            {rev.product?.sku && <span>{rev.product.sku}</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {rev.userId ? (
                        <Link to={`/admin/users/${rev.userId}`} className="reviews-customer-link">
                          {rev.userName || 'Customer'}
                        </Link>
                      ) : (
                        <span>{rev.userName || 'Customer'}</span>
                      )}
                    </td>
                    <td>
                      <div className="reviews-rating-row">
                        {renderStars(rev.rating)}
                        <span className="reviews-rating-num">{rev.rating}.0</span>
                      </div>
                    </td>
                    <td>
                      {rev.comment ? (
                        <div className="reviews-comment-cell" title={rev.comment}>
                          {rev.comment}
                        </div>
                      ) : (
                        <span className="reviews-comment-empty">No written comment</span>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatReviewDate(rev.createdAt)}</td>
                    <td>
                      <div className="category-actions">
                        <button
                          type="button"
                          onClick={() => setActiveReview(rev)}
                          className="cat-action-btn"
                          title="Inspect Review"
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rev)}
                          className="cat-action-btn delete"
                          title="Delete Review"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="categories-footer">
          <div className="categories-footer-left">
            <div>
              Showing <strong>{pagination.showingFrom}</strong>–
              <strong>{pagination.showingTo}</strong> of{' '}
              <strong>{pagination.totalReviews}</strong> reviews
            </div>
            <span className="footer-limit-dot" aria-hidden="true">•</span>
            <PageLimitInput
              id="reviews-page-limit"
              value={limit}
              onChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
            />
          </div>

          <div className="categories-footer-right">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="cat-page-nav-btn"
            >
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setPage(pageNum)}
                className={page === pageNum ? 'page-btn active' : 'page-btn'}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="cat-page-nav-btn"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Review Details Modal */}
      {activeReview && (
        <div
          className="block-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveReview(null);
          }}
        >
          <div className="block-modal-card reviews-detail-card" role="dialog" aria-modal="true">
            <div className="reviews-detail-header">
              <h2>Review Details</h2>
              <button
                type="button"
                onClick={() => setActiveReview(null)}
                className="cat-action-btn"
                aria-label="Close review details"
              >
                <X size={16} />
              </button>
            </div>

            <div className="reviews-detail-meta">
              <div>
                <strong>Product:</strong> {activeReview.product?.name}
                {activeReview.category?.name ? ` (${activeReview.category.name})` : ''}
              </div>
              <div>
                <strong>Reviewer:</strong> {activeReview.userName}
              </div>
              <div className="reviews-rating-row">
                <strong>Rating:</strong> {renderStars(activeReview.rating)} ({activeReview.rating}/5)
              </div>
              <div>
                <strong>Submitted:</strong> {formatReviewDate(activeReview.createdAt)}
              </div>
            </div>

            <div className="reviews-detail-comment">
              {activeReview.comment || 'No written comment provided.'}
            </div>

            <div className="block-modal-actions" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="block-modal-cancel"
                onClick={() => setActiveReview(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="block-modal-confirm"
                onClick={() => setDeleteTarget(activeReview)}
              >
                Delete Review
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div
          className="block-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="block-modal-card" role="dialog" aria-modal="true">
            <div className="block-modal-icon">
              <Trash2 size={22} />
            </div>
            <h2>Delete this review?</h2>
            <p>
              Remove {deleteTarget.userName}&apos;s {deleteTarget.rating}-star review from{' '}
              <strong>{deleteTarget.product?.name}</strong>? The product&apos;s average rating will
              be recalculated.
            </p>
            <div className="block-modal-actions">
              <button
                type="button"
                className="block-modal-cancel"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="block-modal-confirm"
                onClick={handleDeleteReview}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
