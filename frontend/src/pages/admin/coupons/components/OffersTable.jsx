// Offers Table: displays product & category offers with active toggle and delete action

import { FolderTree, Package, Percent, Trash2 } from 'lucide-react';
import TimelessLoader from '@/components/common/TimelessLoader';
import StatusSegmentedToggle from '@/components/common/StatusSegmentedToggle';

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

export default function OffersTable({
  offers,
  loading,
  togglingId,
  onToggle,
  onDeleteRequest,
}) {
  return (
    <div className="categories-table-card">
      <div className="categories-table-scroll">
        <table className="categories-table">
          <thead>
            <tr>
              <th>Offer Title</th>
              <th>Type</th>
              <th>Target</th>
              <th>Discount</th>
              <th>Usage</th>
              <th>Validity</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="table-empty-cell">
                  <TimelessLoader size="md" label="Loading offers..." />
                </td>
              </tr>
            ) : offers.length === 0 ? (
              <tr>
                <td colSpan={8} className="table-empty-cell">
                  No offers created yet.
                </td>
              </tr>
            ) : (
              offers.map((offer) => {
                const isProduct = offer.type === 'PRODUCT';
                const targetName = isProduct
                  ? offer.product?.name || 'Deleted Product'
                  : offer.category?.name || 'Deleted Category';
                const targetSub = isProduct && offer.product?.sku ? `SKU: ${offer.product.sku}` : '';
                const usageText =
                  (offer.usageLimit || 0) > 0
                    ? `${offer.usageCount || 0} / ${offer.usageLimit}`
                    : `${offer.usageCount || 0} / ∞`;

                return (
                  <tr key={offer._id}>
                    <td>
                      <div className="category-name-cell">
                        <div className="category-icon-box">
                          <Percent size={18} color="#ff5722" />
                        </div>
                        <div className="category-title">{offer.title}</div>
                      </div>
                    </td>
                    <td>
                      <span
                        className="items-count-pill"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                      >
                        {isProduct ? <Package size={13} /> : <FolderTree size={13} />}
                        {isProduct ? 'Product' : 'Category'}
                      </span>
                    </td>
                    <td>
                      <div className="category-title" style={{ fontSize: '13.5px' }}>
                        {targetName}
                      </div>
                      {targetSub && <div className="category-desc">{targetSub}</div>}
                    </td>
                    <td>
                      <span className="items-count-pill">{offer.discountPercentage}% OFF</span>
                    </td>
                    <td>{usageText}</td>
                    <td style={{ fontSize: '13px', color: '#4b5563' }}>
                      {formatDate(offer.startDate)} – {formatDate(offer.endDate)}
                    </td>
                    <td>
                      <StatusSegmentedToggle
                        isOn={Boolean(offer.isActive)}
                        offLabel="Inactive"
                        disabled={togglingId === offer._id}
                        onToggle={() => onToggle(offer)}
                        ariaLabel={`Status for offer ${offer.title}`}
                      />
                    </td>
                    <td>
                      <div className="category-actions">
                        <button
                          type="button"
                          className="cat-action-btn delete"
                          title="Delete Offer"
                          aria-label={`Delete offer ${offer.title}`}
                          onClick={() => onDeleteRequest(offer)}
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
    </div>
  );
}
