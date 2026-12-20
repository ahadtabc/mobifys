// Section 04: Inventory & Pricing (Base Fields or Variant Matrix + Bulk Tier Fill)

import { POSITIVE_PRICE_REGEX, WHOLE_NUMBER_REGEX } from './productFormHelpers';

export default function InventoryPricingSection({
  register,
  errors,
  getValues,
  trigger,
  hasVariantOptions,
  colorOptions,
  sortedTierOptions,
  variantCombinations,
  variantCellErrors,
  tierQuickSummary,
  handleTierQuickPriceChange,
  handleUpdateVariantCell,
}) {
  return (
    <div className="cat-section-card">
      <div className="cat-section-head">
        <div className="cat-section-title-group">
          <span className="cat-step-num">04</span>
          <div>
            <h2>Inventory &amp; Pricing</h2>
            <p className="cat-section-sub">
              {hasVariantOptions
                ? 'Set pricing, stock, max quantity per order, and SKU for your selected options'
                : 'Set Default Stock Quantity, Max Order Limit, and product pricing'}
            </p>
          </div>
        </div>
        <span className="cat-field-hint">Currency: INR (₹) • Inclusive of 18% GST</span>
      </div>

      {!hasVariantOptions ? (
        <>
          <div className="cat-two-col">
            <div className="cat-field">
              <label htmlFor="prod-stock">Default Stock Quantity *</label>
              <input
                id="prod-stock"
                type="text"
                inputMode="numeric"
                placeholder="Enter stock quantity"
                className={`cat-input ${errors.stock ? 'has-error' : ''}`}
                {...register('stock', {
                  validate: (value) => {
                    const clean = String(value ?? '').trim();
                    if (!clean) return 'Stock quantity is required';
                    if (!WHOLE_NUMBER_REGEX.test(clean)) {
                      return 'Stock must be a non-negative whole number (no special characters)';
                    }
                    return true;
                  },
                })}
              />
              {errors.stock && <p className="field-error-text">{errors.stock.message}</p>}
            </div>

            <div className="cat-field">
              <label htmlFor="prod-max-qty">Max Qty Per Order</label>
              <input
                id="prod-max-qty"
                type="text"
                inputMode="numeric"
                placeholder="Enter max order quantity"
                className={`cat-input ${errors.maxOrderQuantity ? 'has-error' : ''}`}
                {...register('maxOrderQuantity', {
                  validate: (value) => {
                    const clean = String(value ?? '').trim();
                    if (!clean) return true;
                    if (!WHOLE_NUMBER_REGEX.test(clean)) {
                      return 'Max qty must be a whole number between 1 and 20';
                    }
                    const num = Number(clean);
                    if (num < 1 || num > 20) {
                      return 'Max qty per order must be between 1 and 20';
                    }
                    return true;
                  },
                })}
              />
              {errors.maxOrderQuantity && (
                <p className="field-error-text">{errors.maxOrderQuantity.message}</p>
              )}
            </div>
          </div>

          <div className="cat-two-col">
            <div className="cat-field">
              <label htmlFor="prod-mrp">Base MRP / Original Price (₹) *</label>
              <input
                id="prod-mrp"
                type="text"
                inputMode="decimal"
                placeholder="Enter MRP"
                className={`cat-input ${errors.regularPrice ? 'has-error' : ''}`}
                {...register('regularPrice', {
                  validate: (value) => {
                    const clean = String(value ?? '').trim();
                    if (!clean) return 'Regular price (MRP) is required';
                    if (!POSITIVE_PRICE_REGEX.test(clean) || Number(clean) <= 0) {
                      return 'MRP must be a valid number greater than 0';
                    }
                    return true;
                  },
                  onChange: () => {
                    if (String(getValues('salePrice') ?? '').trim()) {
                      trigger('salePrice');
                    }
                  },
                })}
              />
              {errors.regularPrice && (
                <p className="field-error-text">{errors.regularPrice.message}</p>
              )}
            </div>

            <div className="cat-field">
              <label htmlFor="prod-sale">Base Sale / Offer Price (₹) *</label>
              <input
                id="prod-sale"
                type="text"
                inputMode="decimal"
                placeholder="Enter sale price"
                className={`cat-input ${errors.salePrice ? 'has-error' : ''}`}
                {...register('salePrice', {
                  validate: (value) => {
                    const clean = String(value ?? '').trim();
                    if (!clean) return 'Selling price is required';
                    if (!POSITIVE_PRICE_REGEX.test(clean) || Number(clean) <= 0) {
                      return 'Selling price must be greater than 0';
                    }
                    const mrpClean = String(getValues('regularPrice') ?? '').trim();
                    if (POSITIVE_PRICE_REGEX.test(mrpClean) && Number(mrpClean) > 0) {
                      if (Number(clean) > Number(mrpClean)) {
                        return 'Selling price cannot be greater than MRP';
                      }
                    }
                    return true;
                  },
                })}
              />
              {errors.salePrice && (
                <p className="field-error-text">{errors.salePrice.message}</p>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="prod-variant-pricing-wrap">
          <div className="prod-variant-pricing-head">
            <div>
              <h3>
                Prices for Selected Options ({variantCombinations.length})
              </h3>
              <p>
                Set MRP, offer price, stock, max quantity, and SKU for each option
              </p>
            </div>
          </div>

          {sortedTierOptions.length > 0 && (
            <div className="prod-tier-quick-grid">
              {sortedTierOptions.map((tier) => {
                const summary = tierQuickSummary[tier.name.toLowerCase()] || {};
                const getQuickFieldProps = (field, defaultPlaceholder) => {
                  const info = summary[field] || { value: '', isMixed: false };
                  return {
                    value: info.value,
                    placeholder: info.isMixed ? 'Mixed values' : defaultPlaceholder,
                  };
                };
                return (
                  <div key={tier.id} className="prod-tier-quick-card">
                    <div className="prod-tier-quick-top">
                      <strong>Bulk-Fill {tier.name} Variants</strong>
                      <span className="prod-tier-quick-hint">
                        Applies to all {tier.name} rows
                      </span>
                    </div>
                    <div className="prod-tier-quick-inputs">
                      <label className="prod-mini-field">
                        <span>MRP (₹)</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          {...getQuickFieldProps('regularPrice', 'Set MRP for all')}
                          onChange={(e) =>
                            handleTierQuickPriceChange(
                              tier.name,
                              'regularPrice',
                              e.target.value
                            )
                          }
                        />
                      </label>
                      <label className="prod-mini-field">
                        <span>Offer Price (₹)</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          {...getQuickFieldProps('salePrice', 'Set offer price')}
                          onChange={(e) =>
                            handleTierQuickPriceChange(
                              tier.name,
                              'salePrice',
                              e.target.value
                            )
                          }
                        />
                      </label>
                      <label className="prod-mini-field">
                        <span>Stock Qty</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          {...getQuickFieldProps('stock', 'Set stock qty')}
                          onChange={(e) =>
                            handleTierQuickPriceChange(
                              tier.name,
                              'stock',
                              e.target.value
                            )
                          }
                        />
                      </label>
                      <label className="prod-mini-field">
                        <span>Max Qty Per Order</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          {...getQuickFieldProps('maxOrderQuantity', 'Set max qty')}
                          onChange={(e) =>
                            handleTierQuickPriceChange(
                              tier.name,
                              'maxOrderQuantity',
                              e.target.value
                            )
                          }
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="prod-variant-table-scroll">
            <table className="prod-variant-table">
              <thead>
                <tr>
                  {colorOptions.length > 0 && <th className="prod-col-color">Color</th>}
                  {sortedTierOptions.length > 0 && <th className="prod-col-tier">Tier</th>}
                  <th className="prod-col-price">MRP (₹) *</th>
                  <th className="prod-col-price">Offer Price (₹) *</th>
                  <th className="prod-col-qty">Stock *</th>
                  <th className="prod-col-qty">Max Qty</th>
                  <th className="prod-col-sku">SKU</th>
                </tr>
              </thead>
              <tbody>
                {variantCombinations.map((row) => {
                  const rowErrors = variantCellErrors[row.key] || {};
                  return (
                    <tr key={row.key}>
                      {colorOptions.length > 0 && (
                        <td>
                          <div className="prod-variant-label-cell">
                            {row.color ? (
                              <>
                                <span
                                  className="prod-swatch-dot"
                                  style={{ backgroundColor: row.hex }}
                                />
                                <strong>{row.color}</strong>
                              </>
                            ) : (
                              <span className="prod-variant-empty">—</span>
                            )}
                          </div>
                        </td>
                      )}
                      {sortedTierOptions.length > 0 && (
                        <td>
                          {row.tier ? (
                            <span className="prod-tier-pill">{row.tier}</span>
                          ) : (
                            <span className="prod-variant-empty">—</span>
                          )}
                        </td>
                      )}
                      <td>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="Enter MRP"
                          value={row.regularPrice}
                          title={rowErrors.regularPrice || ''}
                          onChange={(e) =>
                            handleUpdateVariantCell(row.key, 'regularPrice', e.target.value)
                          }
                          className={`prod-table-input${rowErrors.regularPrice ? ' has-error' : ''}`}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="Enter sale price"
                          value={row.salePrice}
                          title={rowErrors.salePrice || ''}
                          onChange={(e) =>
                            handleUpdateVariantCell(row.key, 'salePrice', e.target.value)
                          }
                          className={`prod-table-input${rowErrors.salePrice ? ' has-error' : ''}`}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Enter stock"
                          value={row.stock}
                          title={rowErrors.stock || ''}
                          onChange={(e) =>
                            handleUpdateVariantCell(row.key, 'stock', e.target.value)
                          }
                          className={`prod-table-input prod-table-input--compact${rowErrors.stock ? ' has-error' : ''}`}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Enter max qty"
                          value={row.maxOrderQuantity}
                          title={rowErrors.maxOrderQuantity || ''}
                          onChange={(e) =>
                            handleUpdateVariantCell(
                              row.key,
                              'maxOrderQuantity',
                              e.target.value
                            )
                          }
                          className={`prod-table-input prod-table-input--compact${rowErrors.maxOrderQuantity ? ' has-error' : ''}`}
                        />
                      </td>
                      <td>
                        <div className="prod-sku-cell-wrap">
                          <input
                            type="text"
                            placeholder="Enter variant SKU"
                            value={row.sku}
                            title={rowErrors.sku || ''}
                            onChange={(e) =>
                              handleUpdateVariantCell(
                                row.key,
                                'sku',
                                e.target.value.toUpperCase()
                              )
                            }
                            className={`prod-table-input${rowErrors.sku ? ' has-error' : ''}`}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
