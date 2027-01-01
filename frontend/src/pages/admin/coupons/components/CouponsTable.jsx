// Coupon Table & Pagination Footer

import { ChevronLeft, ChevronRight, Pencil, Ticket, Trash2 } from 'lucide-react';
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
              <th>Code &amp; Name</th>
              <th>Discount</th>
              <th>Usage</th>
              <th>Min Cart</th>
              <th>Expiry</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="table-empty-cell">
                  <TimelessLoader size="md" label="Loading coupons..." />
                </td>
              </tr>
            ) : coupons.length === 0 ? (
              <tr>
                <td colSpan={7} className="table-empty-cell">
                  No coupons created yet.
                </td>
              </tr>
            ) : (
              coupons.map((c) => {
                const usageText =
                  c.usageLimit > 0
                    ? `${c.usageCount || 0} / ${c.usageLimit}`
                    : `${c.usageCount || 0} / ∞`;
                const expiryText = c.expiresAt
                  ? new Date(c.expiresAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'No expiry';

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
                    <td>{usageText}</td>
                    <td>
                      {c.minOrderAmount > 0
                        ? `₹${Number(c.minOrderAmount).toLocaleString('en-IN')}`
                        : 'No minimum'}
                    </td>
                    <td>{expiryText}</td>
                    <td>
                      <StatusSegmentedToggle
                        isOn={c.isActive}
                        offLabel="Inactive"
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
