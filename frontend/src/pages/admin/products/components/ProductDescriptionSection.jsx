// Section 05: Product Description (Per-Tier Tabs or Single Description)

export default function ProductDescriptionSection({
  sortedTierOptions,
  activeDescTier,
  setSelectedDescTier,
  tierDescriptions,
  handleTierDescriptionChange,
  register,
  errors,
}) {
  return (
    <div className="cat-section-card">
      <div className="cat-section-head">
        <div className="cat-section-title-group">
          <span className="cat-step-num">05</span>
          <div>
            <h2>Product Description</h2>
            <p className="cat-section-sub">
              {sortedTierOptions.length > 0
                ? 'Click a configuration tier tab to write its description (not tied to color)'
                : 'Detailed product specifications shown on the store page'}
            </p>
          </div>
        </div>
        {sortedTierOptions.length > 0 && (
          <span className="cat-field-hint">
            {sortedTierOptions.length} tier{sortedTierOptions.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {sortedTierOptions.length > 0 ? (
        <>
          <div
            className="prod-color-tabs-bar"
            role="tablist"
            aria-label="Select configuration tier for description"
          >
            {sortedTierOptions.map((tier) => {
              const isActive = activeDescTier.toLowerCase() === tier.name.toLowerCase();
              const hasDesc = Boolean(
                String(tierDescriptions[tier.name.toLowerCase()] || '').trim()
              );
              return (
                <button
                  key={tier.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedDescTier(tier.name)}
                  className={`prod-color-tab ${isActive ? 'is-active' : ''}`}
                >
                  <span>{tier.name}</span>
                  <span className={`prod-color-tab-count ${hasDesc ? '' : 'is-empty'}`}>
                    {hasDesc ? 'Added' : 'Empty'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="cat-field">
            <label htmlFor="prod-desc-tier">{activeDescTier} Description *</label>
            <textarea
              id="prod-desc-tier"
              rows={4}
              value={tierDescriptions[activeDescTier.toLowerCase()] || ''}
              onChange={(e) => handleTierDescriptionChange(activeDescTier, e.target.value)}
              placeholder={`Describe ${activeDescTier} capabilities, sensors, battery life, and warranty...`}
              className="cat-textarea"
            />
          </div>
        </>
      ) : (
        <div className="cat-field">
          <label htmlFor="prod-desc">Full Description *</label>
          <textarea
            id="prod-desc"
            rows={4}
            placeholder="Describe capabilities, sensors, battery life, and warranty..."
            className={`cat-textarea ${errors.description ? 'has-error' : ''}`}
            {...register('description', { required: 'Product description is required' })}
          />
          {errors.description && (
            <p className="field-error-text">{errors.description.message}</p>
          )}
        </div>
      )}
    </div>
  );
}
