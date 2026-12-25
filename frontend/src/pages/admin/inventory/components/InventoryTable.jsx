// Inventory Table & Pagination: variant/product stock editing rows and page controls

import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, ChevronLeft, ChevronRight, Loader2, Pencil, Save } from 'lucide-react';
import TimelessLoader from '@/components/common/TimelessLoader';
import PageLimitInput from '@/components/common/PageLimitInput';

const GROUP_TONE_COUNT = 2;

const buildGroupedRows = (rows = []) => {
  const groupCountMap = new Map();
  const groupIndexMap = new Map();

  rows.forEach((row) => {
    const pid = String(row.product?._id || row.rowKey);
    if (!groupIndexMap.has(pid)) {
      groupIndexMap.set(pid, groupIndexMap.size);
    }
    groupCountMap.set(pid, (groupCountMap.get(pid) || 0) + 1);
  });

  return rows.map((row, idx) => {
    const pid = String(row.product?._id || row.rowKey);
    const prevPid = idx > 0 ? String(rows[idx - 1].product?._id || rows[idx - 1].rowKey) : '';
    const nextPid =
      idx < rows.length - 1 ? String(rows[idx + 1].product?._id || rows[idx + 1].rowKey) : '';
    const groupIndex = groupIndexMap.get(pid) || 0;

    return {
      ...row,
      groupIndex,
      toneIndex: groupIndex % GROUP_TONE_COUNT,
      groupSize: groupCountMap.get(pid) || 1,
      isGroupStart: pid !== prevPid,
      isGroupEnd: pid !== nextPid,
    };
  });
};

const getStockBadge = (stockValue) => {
  const qty = Number(stockValue) || 0;
  if (qty <= 0) return { label: 'Out of Stock', className: 'blocked' };
  if (qty <= 5) return { label: 'Low Stock', className: 'inactive' };
  return { label: 'In Stock', className: 'active' };
};

export default function InventoryTable({
  loading,
  displayedRows,
  draftStocks,
  setDraftStocks,
  savingKey,
  onStepStock,
  onSaveStock,
  showingFrom,
  showingTo,
  page,
  setPage,
  limit,
  setLimit,
  pagination,
}) {
  const groupedRows = buildGroupedRows(displayedRows);

  return (
    <div className="categories-table-card">
      <div className="categories-table-scroll">
        <table className="categories-table inventory-excel-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Variant / SKU</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Update Stock</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="table-empty-cell">
                  <TimelessLoader size="md" label="Loading inventory..." />
                </td>
              </tr>
            ) : displayedRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="table-empty-cell">
                  No products match your inventory filter.
                </td>
              </tr>
            ) : (
              groupedRows.map((row) => {
                const badge = getStockBadge(row.stockValue);
                const isSaving = savingKey === row.rowKey;
                const draftVal = draftStocks[row.rowKey] ?? String(row.stockValue);
                const parsedDraft = Number(draftVal);
                const isValidDraft =
                  draftVal !== '' && Number.isInteger(parsedDraft) && parsedDraft >= 0;
                const isDirty = isValidDraft && parsedDraft !== Number(row.stockValue);
                const rowClasses = [
                  'inv-group-row',
                  row.groupSize > 1 ? 'is-grouped-child' : 'is-single-row',
                  row.isGroupStart ? 'is-group-start' : '',
                  row.isGroupEnd ? 'is-group-end' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                const groupLeadImage = row.product.images?.[0] || row.rowImage;

                return (
                  <Fragment key={row.rowKey}>
                    {row.isGroupStart && row.groupSize > 1 && (
                      <tr className="inv-group-banner-row">
                        <td colSpan={5}>
                          <div className="inv-group-banner">
                            <div className="inv-group-banner-left">
                              <div className="category-icon-box inv-group-banner-thumb">
                                {groupLeadImage ? (
                                  <img src={groupLeadImage} alt={row.product.name} />
                                ) : (
                                  <Boxes size={18} />
                                )}
                              </div>
                              <div>
                                <div className="inv-product-title-row">
                                  <Link
                                    to={`/admin/products/edit/${row.product._id}`}
                                    state={{
                                      from: '/admin/inventory',
                                      breadcrumbLabel: row.product.name,
                                    }}
                                    className="category-title inv-banner-title-link"
                                    title={`Edit ${row.product.name}`}
                                  >
                                    {row.product.name}
                                  </Link>
                                  {row.product.brand && (
                                    <span className="inv-brand-chip">{row.product.brand}</span>
                                  )}
                                </div>
                                <div className="category-desc">
                                  Base Price:{' '}
                                  <strong className="inv-base-price-val">
                                    ₹{Number(row.product.salePrice || 0).toLocaleString('en-IN')}
                                  </strong>
                                  {' • '}
                                  <span className="inv-base-variants-count">
                                    {Array.isArray(row.product.variants) &&
                                    row.product.variants.length > 0
                                      ? row.product.variants.length
                                      : row.groupSize}{' '}
                                    {(Array.isArray(row.product.variants) &&
                                    row.product.variants.length > 0
                                      ? row.product.variants.length
                                      : row.groupSize) === 1
                                      ? 'Variant'
                                      : 'Variants'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <Link
                              to={`/admin/products/edit/${row.product._id}`}
                              state={{
                                from: '/admin/inventory',
                                breadcrumbLabel: row.product.name,
                              }}
                              className="inv-banner-edit-btn"
                              title={`Edit ${row.product.name}`}
                            >
                              <Pencil size={13} />
                              <span>Edit Product</span>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )}

                    <tr className={rowClasses}>
                      <td>
                        <div className="category-name-cell">
                          <div className="category-icon-box">
                            {row.rowImage ? (
                              <img
                                src={row.rowImage}
                                alt={`${row.product.name} ${row.variantLabel}`}
                              />
                            ) : (
                              <Boxes size={18} />
                            )}
                          </div>
                          <div>
                            <div className="inv-product-title-row">
                              {row.groupSize > 1 ? (
                                <span className="category-title">{row.variantLabel}</span>
                              ) : (
                                <>
                                  <Link
                                    to={`/admin/products/edit/${row.product._id}`}
                                    state={{
                                      from: '/admin/inventory',
                                      breadcrumbLabel: row.product.name,
                                    }}
                                    className="category-title inv-row-title-link"
                                    title={`Edit ${row.product.name}`}
                                  >
                                    {row.product.name}
                                  </Link>
                                  <Link
                                    to={`/admin/products/edit/${row.product._id}`}
                                    state={{
                                      from: '/admin/inventory',
                                      breadcrumbLabel: row.product.name,
                                    }}
                                    className="inv-inline-edit-link"
                                    title={`Edit ${row.product.name}`}
                                    aria-label={`Edit ${row.product.name}`}
                                  >
                                    <Pencil size={11} />
                                    <span>Edit</span>
                                  </Link>
                                </>
                              )}
                            </div>
                            <div className="category-desc">
                              ₹
                              {Number(
                                row.variant?.salePrice || row.product.salePrice || 0
                              ).toLocaleString('en-IN')}
                              {row.groupSize > 1
                                ? ` • ${row.product.name}`
                                : row.product.brand
                                  ? ` • ${row.product.brand}`
                                  : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                    <td>{row.product.category?.name || '—'}</td>

                    <td>
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontWeight: 600,
                          color: '#374151',
                        }}
                      >
                        {row.colorHex && (
                          <span
                            style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '50%',
                              backgroundColor: row.colorHex,
                              border: '1px solid rgba(0, 0, 0, 0.15)',
                              flexShrink: 0,
                            }}
                          />
                        )}
                        <span>{row.variantLabel}</span>
                      </div>
                      <div>
                        <span className="slug-pill" style={{ marginTop: '4px' }}>
                          {row.skuLabel}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className="stock-count-stack">
                        <span className="stock-count-value">{row.stockValue}</span>
                        <span
                          className={`stock-count-label ${
                            row.stockValue <= 0
                              ? 'out-stock'
                              : row.stockValue <= 5
                                ? 'low-stock'
                                : 'in-stock'
                          }`}
                        >
                          {badge.label}
                        </span>
                      </span>
                    </td>

                    <td style={{ textAlign: 'right' }}>
                      <div className="inv-stock-control">
                        <div className={`inv-stepper-pill ${isDirty ? 'is-dirty' : ''}`}>
                          <button
                            type="button"
                            className="inv-stepper-btn"
                            disabled={isSaving || (parseInt(draftVal, 10) || 0) <= 0}
                            onClick={() => onStepStock(row.rowKey, row.stockValue, -1)}
                            aria-label={`Decrease stock for ${row.product.name}`}
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={draftVal}
                            onChange={(e) =>
                              setDraftStocks((prev) => ({
                                ...prev,
                                [row.rowKey]: e.target.value,
                              }))
                            }
                            aria-label={`Stock for ${row.product.name}`}
                            className="inv-stepper-input"
                          />
                          <button
                            type="button"
                            className="inv-stepper-btn"
                            disabled={isSaving}
                            onClick={() => onStepStock(row.rowKey, row.stockValue, 1)}
                            aria-label={`Increase stock for ${row.product.name}`}
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={!isDirty || isSaving}
                          onClick={() =>
                            onSaveStock(row.product._id, row.variant?._id || null)
                          }
                          title={
                            isSaving
                              ? 'Saving stock...'
                              : isDirty
                                ? `Save stock for ${row.product.name}`
                                : 'No stock changes'
                          }
                          aria-label={`Save stock for ${row.product.name}`}
                          className={`inv-save-btn ${isDirty ? 'is-dirty' : ''} ${
                            isSaving ? 'is-saving' : ''
                          }`}
                        >
                          {isSaving ? (
                            <Loader2 size={15} className="inv-save-spinner" />
                          ) : (
                            <Save size={15} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="categories-footer">
        <div className="categories-footer-left">
          <span>
            Showing {showingFrom}–{showingTo} of {pagination.total} products
          </span>
          <span className="footer-limit-dot">•</span>
          <PageLimitInput
            id="admin-inventory-limit"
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
            aria-label="Previous page"
          >
            <ChevronLeft size={14} />
          </button>
          {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
            .slice(Math.max(0, page - 3), page + 2)
            .map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setPage(pageNum)}
                className={`page-btn ${page === pageNum ? 'active' : ''}`}
              >
                {pageNum}
              </button>
            ))}
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="cat-page-nav-btn"
            aria-label="Next page"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
