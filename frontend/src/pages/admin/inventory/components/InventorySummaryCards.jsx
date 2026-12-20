// Inventory Summary Cards: clickable KPI filters (Total, Low Stock, Out of Stock)

import { AlertTriangle, Boxes, PackageX } from 'lucide-react';

export default function InventorySummaryCards({
  summary,
  stockFilter,
  onSelectStockFilter,
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
        gap: '12px',
      }}
    >
      <button
        type="button"
        onClick={() => onSelectStockFilter('all')}
        className="categories-table-card"
        style={{
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          textAlign: 'left',
          cursor: 'pointer',
          borderColor: stockFilter === 'all' ? '#ff5722' : undefined,
        }}
      >
        <div
          className="category-icon-box"
          style={{ backgroundColor: '#ffffff', color: '#ff5722', borderColor: '#e5e7eb' }}
        >
          <Boxes size={18} />
        </div>
        <div>
          <div style={{ fontSize: '11.5px', color: '#6b7280', fontWeight: 600 }}>Total Products</div>
          <div style={{ fontSize: '19px', fontWeight: 800, color: '#111827', lineHeight: 1.2 }}>
            {summary.totalProducts}
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectStockFilter('low-stock')}
        className="categories-table-card"
        style={{
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          textAlign: 'left',
          cursor: 'pointer',
          borderColor: stockFilter === 'low-stock' ? '#f59e0b' : undefined,
        }}
      >
        <div
          className="category-icon-box"
          style={{ backgroundColor: '#fef3c7', color: '#d97706', borderColor: '#fde68a' }}
        >
          <AlertTriangle size={18} />
        </div>
        <div>
          <div style={{ fontSize: '11.5px', color: '#6b7280', fontWeight: 600 }}>Low Stock (1–5)</div>
          <div style={{ fontSize: '19px', fontWeight: 800, color: '#d97706', lineHeight: 1.2 }}>
            {summary.lowStockCount}
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectStockFilter('out-of-stock')}
        className="categories-table-card"
        style={{
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          textAlign: 'left',
          cursor: 'pointer',
          borderColor: stockFilter === 'out-of-stock' ? '#dc2626' : undefined,
        }}
      >
        <div
          className="category-icon-box"
          style={{ backgroundColor: '#fee2e2', color: '#dc2626', borderColor: '#fecaca' }}
        >
          <PackageX size={18} />
        </div>
        <div>
          <div style={{ fontSize: '11.5px', color: '#6b7280', fontWeight: 600 }}>
            Out of Stock (0)
          </div>
          <div style={{ fontSize: '19px', fontWeight: 800, color: '#dc2626', lineHeight: 1.2 }}>
            {summary.outOfStockCount}
          </div>
        </div>
      </button>
    </div>
  );
}
