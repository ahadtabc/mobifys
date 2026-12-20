// Deal Module 03: Banner Copy & Configured Deals Queue

import { Layers, Pencil, Power, Sparkles, Trash2 } from 'lucide-react';
import { getDealStatus } from './dealOfTheDayHelpers';

export default function DealCopyAndQueueModule({
  form,
  setForm,
  selectedProduct,
  deals,
  nowMs,
  editingDealId,
  handleToggleStatus,
  handleEditDeal,
  handleDelete,
}) {
  return (
    <section className="deal-bento-card">
      <div className="deal-bento-card-head">
        <div className="deal-bento-step">
          <span className="deal-bento-num">03</span>
          <Sparkles size={15} />
          <h3>Copy &amp; Deals Queue</h3>
        </div>
        <span className="deal-queue-count-pill">
          <Layers size={11} />
          {deals.length} Saved
        </span>
      </div>

      <div className="deal-bento-card-body">
        <div className="deal-form-grid">
          <div className="deal-field">
            <label htmlFor="deal-badge-text">Badge Label</label>
            <input
              id="deal-badge-text"
              type="text"
              maxLength={40}
              value={form.badgeText}
              onChange={(e) => setForm((p) => ({ ...p, badgeText: e.target.value }))}
              placeholder="Enter badge text"
            />
          </div>

          <div className="deal-field">
            <label htmlFor="deal-cta-text">CTA Label</label>
            <input
              id="deal-cta-text"
              type="text"
              maxLength={40}
              value={form.ctaText}
              onChange={(e) => setForm((p) => ({ ...p, ctaText: e.target.value }))}
              placeholder="Enter CTA button label"
            />
          </div>

          <div className="deal-field deal-col-span-2">
            <label htmlFor="deal-headline">Custom Headline (Optional)</label>
            <input
              id="deal-headline"
              type="text"
              maxLength={120}
              value={form.headline}
              onChange={(e) => setForm((p) => ({ ...p, headline: e.target.value }))}
              placeholder={selectedProduct?.name || 'Defaults to product name'}
            />
          </div>

          <div className="deal-field deal-col-span-2">
            <label htmlFor="deal-description">Custom Subtitle (Optional)</label>
            <textarea
              id="deal-description"
              rows={2}
              maxLength={280}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Defaults to product description if left blank"
            />
          </div>
        </div>

        <div className="deal-queue-divider">
          <span>Configured Deals ({deals.length})</span>
        </div>

        {deals.length === 0 ? (
          <div className="deal-queue-empty">
            No deals configured yet. Fill Modules 01–03 and publish your first Deal of the Day.
          </div>
        ) : (
          <div className="deal-list-scroll">
            {deals.map((deal) => {
              const status = getDealStatus(deal, nowMs);
              const img = deal.image || deal.product?.images?.[0] || '';
              const variantSummary = [deal.variantColor, deal.variantTier]
                .filter(Boolean)
                .join(' • ');
              return (
                <div
                  key={deal._id}
                  className={`deal-list-item ${editingDealId === deal._id ? 'is-editing' : ''}`}
                >
                  <div className="deal-list-main">
                    {img && (
                      <img
                        src={img}
                        alt={deal.product?.name || 'Deal product'}
                        className="deal-list-thumb"
                      />
                    )}
                    <div className="deal-list-copy">
                      <strong>{deal.headline || deal.product?.name || 'Product Deal'}</strong>
                      <div className="deal-list-sub">
                        <span className={`deal-status-chip ${status.cls}`}>
                          {status.label}
                        </span>
                        {variantSummary && <span>{variantSummary} •</span>}
                        <span>₹{(deal.dealPrice || 0).toLocaleString('en-IN')}</span>
                        {deal.discountPercentage > 0 && (
                          <span>• {deal.discountPercentage}% OFF</span>
                        )}
                        <span>• #{deal.sortOrder ?? 0}</span>
                      </div>
                    </div>
                  </div>

                  <div className="deal-list-actions">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(deal._id)}
                      className="deal-icon-btn"
                      title={deal.isActive ? 'Pause deal' : 'Activate deal'}
                    >
                      <Power size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditDeal(deal)}
                      className="deal-icon-btn"
                      title="Edit deal"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(deal._id)}
                      className="deal-icon-btn danger"
                      title="Delete deal"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
