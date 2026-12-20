// Catalog Empty State: unknown category, out-of-range page, or zero-match fallback

import { Link } from 'react-router-dom';
import { PackageSearch } from 'lucide-react';

export default function CatalogEmptyState({
  hasUnknownCategory,
  selectedCategories,
  filterCategories,
  isOutOfRangePage,
  page,
  totalPages,
  matchedSingleCategory,
  hasSecondaryFilters,
  searchQuery,
  onResetToAllCatalog,
  onPageChange,
  onClearSearchAndSecondaryFilters,
}) {
  return (
    <div className="catalog-empty-state" role="status">
      <div className="catalog-empty-icon">
        <PackageSearch size={30} />
      </div>

      {hasUnknownCategory ? (
        <>
          <h3>Category not found</h3>
          <p>
            The category <strong>“{selectedCategories.join(', ')}”</strong> does not exist or is
            no longer active in our catalog.
          </p>
          <div className="catalog-empty-actions">
            <button
              type="button"
              onClick={onResetToAllCatalog}
              className="catalog-btn-primary"
            >
              Browse All Hardware
            </button>
          </div>
          {filterCategories.length > 0 && (
            <div className="catalog-empty-chips">
              <span>Explore available categories:</span>
              <div className="catalog-empty-chip-list">
                {filterCategories.map((cat) => (
                  <Link
                    key={cat._id}
                    to={`/products?category=${encodeURIComponent(cat.slug)}`}
                    className="catalog-empty-chip"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      ) : isOutOfRangePage ? (
        <>
          <h3>Page {page} not found</h3>
          <p>
            This view only has <strong>{totalPages}</strong>{' '}
            {totalPages === 1 ? 'page' : 'pages'} of available robots.
          </p>
          <div className="catalog-empty-actions">
            <button
              type="button"
              onClick={() => onPageChange(1)}
              className="catalog-btn-primary"
            >
              Go to Page 1
            </button>
            <button
              type="button"
              onClick={onResetToAllCatalog}
              className="catalog-btn-secondary"
            >
              Browse All Hardware
            </button>
          </div>
        </>
      ) : (
        <>
          <h3>
            {matchedSingleCategory && !hasSecondaryFilters && !searchQuery
              ? `No products in ${matchedSingleCategory.name} yet`
              : 'No matching robots found'}
          </h3>
          <p>
            {hasSecondaryFilters || searchQuery
              ? 'Try clearing your search query or adjusting your category, price bracket, brand, or hardware tier filters.'
              : 'There are currently no listed products available in this category.'}
          </p>
          <div className="catalog-empty-actions">
            {(hasSecondaryFilters || searchQuery) && (
              <button
                type="button"
                onClick={onClearSearchAndSecondaryFilters}
                className="catalog-btn-primary"
              >
                {matchedSingleCategory
                  ? `Reset Filters in ${matchedSingleCategory.name}`
                  : 'Reset All Filters'}
              </button>
            )}
            <button
              type="button"
              onClick={onResetToAllCatalog}
              className={
                hasSecondaryFilters || searchQuery
                  ? 'catalog-btn-secondary'
                  : 'catalog-btn-primary'
              }
            >
              Browse All Hardware
            </button>
          </div>
        </>
      )}
    </div>
  );
}
