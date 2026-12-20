// Section 03: Product Images by Color (Upload, Crop, Drag & Drop Reorder)

import { Crop, GripVertical, Trash2, Upload } from 'lucide-react';

export default function ProductGallerySection({
  colorOptions,
  gallery,
  activeColorTab,
  setSelectedImageColor,
  sharedGalleryCount,
  visibleGallery,
  draggedSlotId,
  dragOverSlotId,
  fileInputRef,
  handleFilesSelected,
  handleRecropSlot,
  handleRemoveSlot,
  handleAssignSharedImageToColor,
  handleGalleryDragStart,
  handleGalleryDragEnter,
  handleGalleryDragOver,
  handleGalleryDragLeave,
  handleGalleryDrop,
  handleGalleryDragEnd,
  handleGalleryKeyDown,
}) {
  return (
    <div className="cat-section-card">
      <div className="cat-section-head">
        <div className="cat-section-title-group">
          <span className="cat-step-num">03</span>
          <div>
            <h2>
              {colorOptions.length > 0
                ? 'Product Images by Color (Min 3 Total)'
                : 'Product Media & Gallery (Min 3 Required)'}
            </h2>
            <p className="cat-section-sub">
              {colorOptions.length > 0
                ? 'Click a color tab to upload & crop photos for that color • Drag cards to reorder'
                : 'Each photo is cropped before upload • Drag cards to reorder (first image is cover)'}
            </p>
          </div>
        </div>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: gallery.length >= 3 ? '#059669' : '#dc2626',
          }}
        >
          {gallery.length} of 24 total uploaded (min 3)
        </span>
      </div>

      {colorOptions.length > 0 && (
        <div className="prod-color-tabs-bar" role="tablist" aria-label="Select color for images">
          {colorOptions.map((col) => {
            const isActive = activeColorTab.toLowerCase() === col.name.toLowerCase();
            const count = gallery.filter(
              (g) => g.color.toLowerCase() === col.name.toLowerCase()
            ).length;
            return (
              <button
                key={col.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedImageColor(col.name)}
                className={`prod-color-tab ${isActive ? 'is-active' : ''}`}
              >
                <span className="prod-swatch-dot" style={{ backgroundColor: col.hex }} />
                <span>{col.name}</span>
                <span className={`prod-color-tab-count ${count === 0 ? 'is-empty' : ''}`}>
                  {count} {count === 1 ? 'photo' : 'photos'}
                </span>
              </button>
            );
          })}

          {sharedGalleryCount > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={activeColorTab === '__general__'}
              onClick={() => setSelectedImageColor('__general__')}
              className={`prod-color-tab ${activeColorTab === '__general__' ? 'is-active' : ''}`}
            >
              <span>Shared / Unassigned</span>
              <span className="prod-color-tab-count">{sharedGalleryCount}</span>
            </button>
          )}
        </div>
      )}

      <div className="gallery-grid">
        {visibleGallery.map((item, idx) => {
          const isPrimaryColor =
            colorOptions.length === 0 ||
            item.color.toLowerCase() === colorOptions[0].name.toLowerCase();
          const isCover = isPrimaryColor && idx === 0;
          return (
            <div
              key={item.id}
              draggable
              tabIndex={0}
              aria-label={`Product image ${idx + 1}${isCover ? ' (Cover)' : ''}. Drag or use arrow keys to reorder.`}
              onDragStart={(e) => handleGalleryDragStart(e, item.id)}
              onDragEnter={(e) => handleGalleryDragEnter(e, item.id)}
              onDragOver={(e) => handleGalleryDragOver(e, item.id)}
              onDragLeave={(e) => handleGalleryDragLeave(e, item.id)}
              onDrop={(e) => handleGalleryDrop(e, item.id)}
              onDragEnd={handleGalleryDragEnd}
              onKeyDown={(e) => handleGalleryKeyDown(e, item.id)}
              className={`gallery-slot-card ${isCover ? 'is-cover' : ''} ${
                draggedSlotId === item.id ? 'is-dragging' : ''
              } ${
                dragOverSlotId === item.id &&
                draggedSlotId !== null &&
                draggedSlotId !== item.id
                  ? 'is-drag-over'
                  : ''
              }`}
              title="Drag to reorder"
            >
              {isCover ? (
                <span className="gallery-cover-tag">#1 COVER</span>
              ) : (
                <span className="gallery-order-tag">#{idx + 1}</span>
              )}
              <span className="gallery-drag-handle" aria-hidden="true">
                <GripVertical size={13} />
              </span>
              <img
                src={item.url}
                alt={`${item.color || 'Product'} ${idx + 1}`}
                className="gallery-slot-img"
                draggable={false}
              />
              <div className="gallery-slot-actions">
                {item.sourceFile && (
                  <button
                    type="button"
                    onClick={() => handleRecropSlot(item.id)}
                    className="gallery-slot-btn"
                  >
                    <Crop size={12} /> Crop
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoveSlot(item.id)}
                  className="gallery-slot-btn danger"
                >
                  <Trash2 size={12} /> Remove
                </button>
              </div>
              {activeColorTab === '__general__' && colorOptions.length > 0 && (
                <div className="gallery-assign-row">
                  <button
                    type="button"
                    onClick={() =>
                      handleAssignSharedImageToColor(item.id, colorOptions[0].name)
                    }
                    className="gallery-assign-btn"
                  >
                    Move to {colorOptions[0].name}
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {gallery.length < 24 && activeColorTab !== '__general__' && (
          <>
            <button
              type="button"
              className="gallery-add-tile"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={22} color="#ff5722" />
              <strong>
                {colorOptions.length > 0
                  ? `Add Photos for ${activeColorTab}`
                  : 'Add & Crop Images'}
              </strong>
              <span>Select 1 or more photos (PNG, JPG, WebP)</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFilesSelected}
              style={{ display: 'none' }}
            />
          </>
        )}
      </div>
    </div>
  );
}
