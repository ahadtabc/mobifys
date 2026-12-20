// Section 02: Color Finishes & Configuration Tiers

import { Check, GripVertical, Layers, Palette, Pencil, Plus, X } from 'lucide-react';
import { getSwatchColor } from '@/utils/colorSwatches';

export default function ColorAndTierOptionsSection({
  colorOptions,
  customColorName,
  setCustomColorName,
  customColorHex,
  setCustomColorHex,
  hexManuallyPicked,
  setHexManuallyPicked,
  editingColorId,
  editingColorName,
  setEditingColorName,
  editingColorHex,
  setEditingColorHex,
  draggedColorId,
  dragOverColorId,
  addColorOption,
  startEditColor,
  cancelEditColor,
  saveEditColor,
  removeColorOption,
  handleColorDragStart,
  handleColorDragEnter,
  handleColorDragOver,
  handleColorDragLeave,
  handleColorDrop,
  handleColorDragEnd,
  handleColorKeyDown,
  sortedTierOptions,
  customTierName,
  setCustomTierName,
  editingTierId,
  editingTierName,
  setEditingTierName,
  addTierOption,
  startEditTier,
  cancelEditTier,
  saveEditTier,
  removeTierOption,
}) {
  return (
    <div className="cat-section-card">
      <div className="cat-section-head">
        <div className="cat-section-title-group">
          <span className="cat-step-num">02</span>
          <div>
            <h2>Color Finishes &amp; Configuration Tiers *</h2>
            <p className="cat-section-sub">
              Create, edit, and drag colors to reorder • Add and edit configuration tiers
            </p>
          </div>
        </div>
      </div>

      <div className="prod-options-grid">
        {/* Colors Panel */}
        <div className="prod-option-panel">
          <div className="prod-option-panel-head">
            <div>
              <h3>
                <Palette size={14} color="#ff5722" />
                Color Variants
              </h3>
              <p>Select a shade, name it, edit anytime, or drag to reorder</p>
            </div>
            <span className={`prod-count-pill ${colorOptions.length > 0 ? 'is-active' : ''}`}>
              {colorOptions.length} selected
            </span>
          </div>

          <div className="prod-custom-add-row">
            <label className="prod-color-preview-pill" title="Pick color">
              <span
                className="prod-color-preview-fill"
                style={{ backgroundColor: customColorHex }}
              />
              <input
                type="color"
                value={customColorHex}
                onChange={(e) => {
                  setCustomColorHex(e.target.value);
                  setHexManuallyPicked(true);
                }}
                className="prod-hidden-color-input"
                aria-label="Color swatch"
              />
            </label>
            <input
              type="text"
              value={customColorName}
              onChange={(e) => {
                const nextName = e.target.value;
                setCustomColorName(nextName);
                if (!hexManuallyPicked && nextName.trim()) {
                  setCustomColorHex(getSwatchColor(nextName));
                }
              }}
              placeholder="Enter color name"
              className="prod-custom-input"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addColorOption(customColorName, customColorHex);
                }
              }}
            />
            <button
              type="button"
              onClick={() => addColorOption(customColorName, customColorHex)}
              className="prod-btn-inline-add"
            >
              <Plus size={13} /> Add Color
            </button>
          </div>

          {colorOptions.length > 0 ? (
            <div className="prod-created-list-wrap">
              <div className="prod-created-list-head">
                <span className="prod-mini-label">Created Colors</span>
                {colorOptions.length > 1 && (
                  <span className="prod-reorder-hint">Drag chips to reorder</span>
                )}
              </div>
              <div className="prod-selected-chips">
                {colorOptions.map((col, idx) => {
                  if (editingColorId === col.id) {
                    return (
                      <div key={col.id} className="prod-inline-edit-chip">
                        <label
                          className="prod-inline-edit-swatch"
                          style={{ backgroundColor: editingColorHex }}
                          title="Change swatch color"
                        >
                          <input
                            type="color"
                            value={editingColorHex}
                            onChange={(e) => setEditingColorHex(e.target.value)}
                            className="prod-hidden-color-input"
                            aria-label="Edit color swatch"
                          />
                        </label>
                        <input
                          type="text"
                          value={editingColorName}
                          onChange={(e) => setEditingColorName(e.target.value)}
                          className="prod-inline-edit-input"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveEditColor(col);
                            } else if (e.key === 'Escape') {
                              cancelEditColor();
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => saveEditColor(col)}
                          className="prod-chip-action-btn save"
                          aria-label="Save color changes"
                          title="Save"
                        >
                          <Check size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditColor}
                          className="prod-chip-action-btn"
                          aria-label="Cancel color edit"
                          title="Cancel"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={col.id}
                      draggable={colorOptions.length > 1}
                      tabIndex={0}
                      onDragStart={(e) => handleColorDragStart(e, col.id)}
                      onDragEnter={(e) => handleColorDragEnter(e, col.id)}
                      onDragOver={(e) => handleColorDragOver(e, col.id)}
                      onDragLeave={(e) => handleColorDragLeave(e, col.id)}
                      onDrop={(e) => handleColorDrop(e, col.id)}
                      onDragEnd={handleColorDragEnd}
                      onKeyDown={(e) => handleColorKeyDown(e, col.id)}
                      className={`prod-selected-chip ${
                        colorOptions.length > 1 ? 'is-draggable' : ''
                      } ${draggedColorId === col.id ? 'is-dragging' : ''} ${
                        dragOverColorId === col.id &&
                        draggedColorId !== null &&
                        draggedColorId !== col.id
                          ? 'is-drag-over'
                          : ''
                      }`}
                      title={
                        colorOptions.length > 1
                          ? `Position #${idx + 1} • Drag or use arrow keys to reorder`
                          : col.name
                      }
                    >
                      {colorOptions.length > 1 && (
                        <span className="prod-chip-grip" aria-hidden="true">
                          <GripVertical size={12} />
                        </span>
                      )}
                      <span
                        className="prod-swatch-dot"
                        style={{ backgroundColor: col.hex }}
                      />
                      <span>{col.name}</span>
                      <button
                        type="button"
                        onClick={() => startEditColor(col)}
                        className="prod-chip-action-btn"
                        aria-label={`Edit color ${col.name}`}
                        title="Edit color"
                      >
                        <Pencil size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeColorOption(col.name)}
                        className="prod-chip-action-btn danger"
                        aria-label={`Remove color ${col.name}`}
                        title="Remove color"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="prod-empty-hint">
              No color variants added — add at least 1 color finish.
            </div>
          )}
        </div>

        {/* Configuration Tiers Panel */}
        <div className="prod-option-panel">
          <div className="prod-option-panel-head">
            <div>
              <h3>
                <Layers size={14} color="#ff5722" />
                Configuration Tiers
              </h3>
              <p>Enter a tier name, edit anytime, or add multiple options</p>
            </div>
            <span className={`prod-count-pill ${sortedTierOptions.length > 0 ? 'is-active' : ''}`}>
              {sortedTierOptions.length} selected
            </span>
          </div>

          <div className="prod-custom-add-row">
            <input
              type="text"
              value={customTierName}
              onChange={(e) => setCustomTierName(e.target.value)}
              placeholder="Enter tier name"
              className="prod-custom-input"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTierOption(customTierName);
                }
              }}
            />
            <button
              type="button"
              onClick={() => addTierOption(customTierName)}
              className="prod-btn-inline-add"
            >
              <Plus size={13} /> Add Tier
            </button>
          </div>

          {sortedTierOptions.length > 0 ? (
            <div className="prod-created-list-wrap">
              <span className="prod-mini-label">Created Tiers</span>
              <div className="prod-selected-chips">
                {sortedTierOptions.map((tier) => {
                  if (editingTierId === tier.id) {
                    return (
                      <div key={tier.id} className="prod-inline-edit-chip">
                        <input
                          type="text"
                          value={editingTierName}
                          onChange={(e) => setEditingTierName(e.target.value)}
                          className="prod-inline-edit-input"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveEditTier(tier);
                            } else if (e.key === 'Escape') {
                              cancelEditTier();
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => saveEditTier(tier)}
                          className="prod-chip-action-btn save"
                          aria-label="Save tier changes"
                          title="Save"
                        >
                          <Check size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditTier}
                          className="prod-chip-action-btn"
                          aria-label="Cancel tier edit"
                          title="Cancel"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    );
                  }

                  return (
                    <span key={tier.id} className="prod-selected-chip">
                      {tier.name}
                      <button
                        type="button"
                        onClick={() => startEditTier(tier)}
                        className="prod-chip-action-btn"
                        aria-label={`Edit tier ${tier.name}`}
                        title="Edit tier"
                      >
                        <Pencil size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeTierOption(tier.name)}
                        className="prod-chip-action-btn danger"
                        aria-label={`Remove tier ${tier.name}`}
                        title="Remove tier"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="prod-empty-hint">
              No tiers added — add at least 1 configuration tier.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
