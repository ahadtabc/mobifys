// Coupon Table & Pagination Footer

import { ChevronLeft, ChevronRight, Layers, Package, Pencil, Ticket, Trash2 } from 'lucide-react';
import TimelessLoader from '@/components/common/TimelessLoader';
import PageLimitInput from '@/components/common/PageLimitInput';
import StatusSegmentedToggle from '@/components/common/StatusSegmentedToggle';

export default function CouponsTable({
  coupons,
  loading,
  togglingId,
  page,
  setPage,
  limit,
  setLimit,
  pagination,
  onToggle,
  onEdit,
  onDeleteRequest,
}) {
  return (
    <div className="categories-table-card">
      <div className="categories-table-scroll">
        <table className="categories-table">
          <thead>
            <tr>
              <th>Code &amp; Offer</th>
              <th>Discount</th>
              <th>Applies To</th>
              <th>Min Order</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="table-empty-cell">
                  <TimelessLoader size="md" label="Loading coupons..." />
                </td>
              </tr>
            ) : coupons.length === 0 ? (
              <tr>
                <td colSpan={6} className="table-empty-cell">
                  No coupons created yet.
                </td>
              </tr>
            ) : (
              coupons.map((c) => {
                const catList = Array.isArray(c.applicableCategories)
                  ? c.applicableCategories
                  : [];
                const prodList = Array.isArray(c.applicableProducts)
                  ? c.applicableProducts
                  : [];
                const isSitewide = catList.length === 0 && prodList.length === 0;

                return (
                  <tr key={c._id}>
                    <td>
                      <div className="category-name-cell">
                        <div className="category-icon-box">
                          <Ticket size={18} color="#ff5722" />
                        </div>
                        <div>
                          <div className="category-title">{c.code}</div>
                          <div className="category-desc">{c.title}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="items-count-pill">
                        {c.discountType === 'flat'
                          ? `₹${Number(c.discountValue).toLocaleString('en-IN')} OFF`
                          : `${c.discountValue}% OFF`}
                      </span>
                    </td>
                    <td>
                      <div className="coupon-scope-badges">
                        {isSitewide ? (
                          <span className="coupon-scope-pill">All Products</span>
                        ) : (
                          <>
                            {catList.length > 0 && (
                              <span
                                className="coupon-scope-pill is-category"
                                title={catList.map((cat) => cat?.name || cat).join(', ')}
                              >
                                <Layers size={11} />
                                {catList.length === 1
                                  ? catList[0]?.name || '1 Category'
                                  : `${catList.length} Categories`}
                              </span>
                            )}
                            {prodList.length > 0 && (
                              <span
                                className="coupon-scope-pill is-product"
                                title={prodList.map((prod) => prod?.name || prod).join(', ')}
                              >
                                <Package size={11} />
                                {prodList.length === 1
                                  ? prodList[0]?.name || '1 Product'
                                  : `${prodList.length} Products`}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                    <td>
                      {c.minOrderAmount > 0
                        ? `₹${Number(c.minOrderAmount).toLocaleString('en-IN')}`
                        : 'No minimum'}
                    </td>
                    <td>
                      <StatusSegmentedToggle
                        isOn={c.isActive}
                        offLabel="Paused"
                        disabled={togglingId === c._id}
                        onToggle={() => onToggle(c)}
                        ariaLabel={`Status for coupon ${c.code}`}
                      />
                    </td>
                    <td>
                      <div className="category-actions">
                        <button
                          type="button"
                          onClick={() => onEdit(c)}
                          className="cat-action-btn edit"
                          title="Edit Coupon"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRequest(c)}
                          className="cat-action-btn delete"
                          title="Delete Coupon"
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
            <strong>{pagination.totalCoupons}</strong> coupons
          </div>
          <span className="footer-limit-dot" aria-hidden="true">•</span>
          <PageLimitInput
            id="coupons-page-limit"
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
  );
}
