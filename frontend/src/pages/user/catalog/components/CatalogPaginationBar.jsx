// Catalog Pagination Bar: page summary and numbered controls

import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function CatalogPaginationBar({
  showingFrom,
  showingTo,
  totalProducts,
  page,
  totalPages,
  paginationItems,
  onPageChange,
}) {
  return (
    <nav className="catalog-pagination-bar" aria-label="Catalog pagination">
      <div className="catalog-pagination-info">
        Showing <strong>{showingFrom}</strong>–<strong>{showingTo}</strong> of{' '}
        <strong>{totalProducts}</strong> units
      </div>

      <div className="catalog-pagination-controls">
        <button
          type="button"
          className="catalog-page-nav-btn"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} />
          <span>Prev</span>
        </button>

        <div className="catalog-page-numbers">
          {paginationItems.map((item) =>
            typeof item === 'string' ? (
              <span key={item} className="catalog-page-ellipsis" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                className={`catalog-page-btn${page === item ? ' active' : ''}`}
                aria-label={`Page ${item}`}
                aria-current={page === item ? 'page' : undefined}
              >
                {item}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          className="catalog-page-nav-btn"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <span>Next</span>
          <ChevronRight size={15} />
        </button>
      </div>
    </nav>
  );
}
