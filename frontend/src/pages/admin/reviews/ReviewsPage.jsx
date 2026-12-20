// AdminReviewsPage: admin product reviews moderation and filtering dashboard

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Package,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import ReviewPhotoModal from '@/components/common/ReviewPhotoModal';
import MobifysSelect from '@/components/common/MobifysSelect';
import OrbitLoader from '@/components/common/OrbitLoader';
import PageLimitInput from '@/components/common/PageLimitInput';
import useAdminListLoader from '@/hooks/useAdminListLoader';
import { formatDate } from '@/utils/formatters';
import {
  ReviewDeleteModal,
  ReviewDetailModal,
  ReviewStars,
  ReviewsStatsCards,
} from './components/ReviewsBlocks';
import '@/styles/adminConfirmModal.css';
import '@/styles/adminList.css';
import './ReviewsPage.css';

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

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({
    totalReviews: 0,
    averageRating: 0,
    fiveStarCount: 0,
    lowRatingCount: 0,
  });
  const [categories, setCategories] = useState([]);

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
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

  const [activeReview, setActiveReview] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  useEffect(() => {
    let active = true;
    axiosInstance
      .get('/admin/categories', { params: { page: 1, limit: 100 } })
      .then((catRes) => {
        if (!active) return;
        setCategories(catRes.data?.categories || []);
      })
      .catch(() => {
        if (active) toast.error('Failed to load categories');
      });

    return () => {
      active = false;
    };
  }, []);

  const fetchReviews = useCallback(async () => {
    const { data } = await axiosInstance.get('/admin/reviews', {
      params: {
        search: appliedSearch,
        category: categoryFilter,
        rating: ratingFilter,
        sort: sortBy,
        page,
        limit,
      },
    });
    return data;
  }, [appliedSearch, categoryFilter, ratingFilter, sortBy, page, limit]);

  const applyReviewsResponse = useCallback((data) => {
    setReviews(data.reviews || []);
    if (data.stats) setStats(data.stats);
    if (data.pagination) setPagination(data.pagination);
  }, []);

  const { loading, reload: reloadReviewsList } = useAdminListLoader({
    fetchPage: fetchReviews,
    applyData: applyReviewsResponse,
    errorMessage: 'Failed to load reviews',
  });

  const reloadReviews = async () => {
    await reloadReviewsList();
  };

  const categoryOptions = useMemo(
    () => [
      { value: 'all', label: 'All Categories' },
      ...categories.map((cat) => ({ value: String(cat._id), label: cat.name })),
    ],
    [categories]
  );

  const handleCategoryChange = (nextCategory) => {
    setCategoryFilter(nextCategory);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setCategoryFilter('all');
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
      if (activeReview?._id === deleteTarget._id) setActiveReview(null);
      await reloadReviews();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete review');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="categories-page">
      <div className="categories-header-row">
        <div>
          <h1>Product Reviews</h1>
          <p>
            Inspect customer feedback across products, filter by category or rating, and moderate
            reviews
          </p>
        </div>
      </div>

      <ReviewsStatsCards stats={stats} />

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

      <div className="categories-table-card">
        <div className="categories-table-scroll">
          <table className="categories-table reviews-mobifys-table">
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
                    <OrbitLoader size="md" label="Loading reviews..." />
                  </td>
                </tr>
              ) : reviews.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    No reviews match the selected filters.
                  </td>
                </tr>
              ) : (
                reviews.map((rev) => {
                  const customerName = rev.userName || 'Customer';
                  const customerInitials = customerName
                    .split(' ')
                    .filter(Boolean)
                    .map((p) => p[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2);

                  return (
                    <tr
                      key={`${rev.product?._id}-${rev._id}`}
                      className="reviews-mobifys-row"
                      onClick={(e) => {
                        if (e.target.closest('a, button')) return;
                        if (window.getSelection()?.toString()) return;
                        setActiveReview(rev);
                      }}
                    >
                      <td>
                        <div className="reviews-product-cell">
                          <div className="reviews-product-thumb-wrap">
                            {rev.product?.image ? (
                              <img
                                src={rev.product.image}
                                alt={rev.product.name}
                                className="reviews-product-thumb"
                              />
                            ) : (
                              <Package size={15} />
                            )}
                          </div>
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
                              {rev.product?.sku && (
                                <span className="slug-pill">
                                  {rev.product.sku}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="reviews-customer-cell">
                          <span className="reviews-customer-avatar" aria-hidden="true">
                            {customerInitials || 'U'}
                          </span>
                          {rev.userId ? (
                            <Link to={`/admin/users/${rev.userId}`} className="reviews-customer-link">
                              {customerName}
                            </Link>
                          ) : (
                            <span className="reviews-customer-link">{customerName}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="reviews-rating-row">
                          <ReviewStars rating={rev.rating} />
                          <span className="reviews-rating-num">{rev.rating}.0</span>
                        </div>
                      </td>
                      <td>
                        {rev.comment ? (
                          <div className="reviews-comment-cell" title={rev.comment}>
                            {rev.comment}
                          </div>
                        ) : !(rev.images?.length > 0) ? (
                          <span className="reviews-comment-empty">No written comment</span>
                        ) : null}
                        {rev.images?.length > 0 && (
                          <div className="reviews-table-photos">
                            {rev.images.slice(0, 4).map((src, imgIdx) => (
                              <button
                                key={src}
                                type="button"
                                className="reviews-table-photo-btn"
                                title="Click to preview review photo"
                                aria-label={`Preview review photo ${imgIdx + 1}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPreviewImage({
                                    images: rev.images,
                                    initialIndex: imgIdx,
                                    reviewerName: customerName,
                                    rating: rev.rating,
                                    date: rev.createdAt,
                                    productName: rev.product?.name || '',
                                    caption: rev.comment || rev.product?.name || '',
                                  });
                                }}
                              >
                                <img src={src} alt="Review attachment" loading="lazy" />
                              </button>
                            ))}
                            {rev.images.length > 4 && (
                              <span className="reviews-table-photo-more">
                                +{rev.images.length - 4}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '12px', color: '#4b5563', fontWeight: 500 }}>
                        {formatDate(rev.createdAt)}
                      </td>
                      <td>
                        <div className="category-actions">
                          <button
                            type="button"
                            onClick={() => setActiveReview(rev)}
                            className="cat-action-btn"
                            title="Inspect Review"
                            aria-label={`Inspect review by ${rev.user?.name || 'customer'}`}
                          >
                            <Eye size={16} />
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>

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

      <ReviewDetailModal
        activeReview={activeReview}
        onClose={() => setActiveReview(null)}
        onDeleteRequest={setDeleteTarget}
        onPreviewImage={(imageUrl, revObj, idx = 0) =>
          setPreviewImage({
            images: revObj?.images?.length ? revObj.images : [imageUrl],
            initialIndex: idx,
            reviewerName: revObj?.userName || 'Customer',
            rating: revObj?.rating || 0,
            date: revObj?.createdAt || '',
            productName: revObj?.product?.name || '',
            caption: revObj?.comment || revObj?.product?.name || '',
          })
        }
      />

      <ReviewDeleteModal
        deleteTarget={deleteTarget}
        deleting={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteReview}
      />

      <ReviewPhotoModal
        isOpen={Boolean(previewImage)}
        images={previewImage?.images || []}
        initialIndex={previewImage?.initialIndex || 0}
        productName={previewImage?.productName || ''}
        reviewerName={previewImage?.reviewerName || ''}
        rating={previewImage?.rating || 0}
        date={previewImage?.date || ''}
        caption={previewImage?.caption || ''}
        badgeLabel="ADMIN REVIEW"
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
}
