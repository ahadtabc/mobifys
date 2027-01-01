// Brand Details Page: displays brand metadata and linked products
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Pencil,
  Trash2,
  ArrowLeft,
  Search,
  X,
  Ban,
  ShieldCheck,
  Award,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import useAdminBreadcrumb from '@/components/admin/layout/useAdminBreadcrumb';
import '@/styles/adminConfirmModal.css';
import '@/styles/adminList.css';
import '@/styles/pages/admin/categories/CategoryDetailsPage.css';

const getSafeExternalUrl = (url = '') => {
  const trimmed = String(url || '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
};

export default function BrandDetailsPage() {
  // --- State ---
  const { id } = useParams();
  const navigate = useNavigate();

  const [brand, setBrand] = useState(null);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalProducts: 0,
  });
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [togglingBlock, setTogglingBlock] = useState(false);

  useAdminBreadcrumb(brand?.name);

  // --- Effects ---
  useEffect(() => {
    let active = true;
    axiosInstance
      .get(`/admin/brands/${id}`, {
        params: { search: appliedSearch, page, limit: 8 },
      })
      .then(({ data }) => {
        if (!active) return;
        setBrand(data.brand);
        setProducts(data.products || []);
        if (data.pagination) setPagination(data.pagination);
      })
      .catch((err) => {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load brand');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, appliedSearch, page]);

  // --- Handlers ---
  const handleToggleBlock = async () => {
    if (!brand || togglingBlock) return;
    try {
      setTogglingBlock(true);
      const { data } = await axiosInstance.patch(`/admin/brands/${id}/toggle-block`);
      setBrand((prev) => (prev ? { ...prev, isBlocked: data.brand.isBlocked } : prev));
      toast.success(data.message);
      window.dispatchEvent(new Event('brands-updated'));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update block status');
    } finally {
      setTogglingBlock(false);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleting(true);
      const { data } = await axiosInstance.delete(`/admin/brands/${id}`);
      toast.success(data.message);
      window.dispatchEvent(new Event('brands-updated'));
      navigate('/admin/brands');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  // --- Render ---
  if (loading) return <TimelessLoader section label="Loading brand..." />;
  if (!brand) return <div style={{ fontSize: '12px', color: '#dc2626' }}>Brand not found.</div>;

  const safeWebsiteUrl = getSafeExternalUrl(brand.website);

  return (
    <div className="cat-details-page">
      {/* Header */}
      <div className="cat-details-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div className="category-icon-box" style={{ width: 52, height: 52 }}>
            {brand.logo ? <img src={brand.logo} alt={brand.name} /> : <Award size={22} />}
          </div>
          <div>
            <div className="cat-details-title-group">
              <h1>{brand.name}</h1>
              <span
                className={`cat-details-status-pill ${
                  brand.isBlocked ? 'blocked' : brand.isListed ? 'active' : 'inactive'
                }`}
              >
                {brand.isBlocked ? 'BLOCKED' : brand.isListed ? 'ACTIVE' : 'INACTIVE'}
              </span>
            </div>
            <p className="cat-details-meta">
              Created {new Date(brand.createdAt).toLocaleDateString('en-IN')} â€¢{' '}
              {brand.productCount || 0} Items Linked
            </p>
          </div>
        </div>

        <div className="cat-details-actions">
          <Link to="/admin/brands" className="btn-back-users">
            <ArrowLeft size={14} /> Back
          </Link>
          <button
            type="button"
            disabled={togglingBlock}
            onClick={handleToggleBlock}
            className={brand.isBlocked ? 'btn-cat-unblock-outline' : 'btn-cat-delete-outline'}
          >
            {brand.isBlocked ? <ShieldCheck size={14} /> : <Ban size={14} />}
            {togglingBlock
              ? 'Updating...'
              : brand.isBlocked
                ? 'Unblock Brand'
                : 'Block Brand'}
          </button>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="btn-cat-delete-outline"
          >
            <Trash2 size={14} /> Delete Brand
          </button>
          <Link to={`/admin/brands/edit/${brand._id}`} className="btn-add-category">
            <Pencil size={14} /> Edit Brand
          </Link>
        </div>
      </div>

      {/* Metadata */}
      <div className="cat-meta-card">
        <div className="cat-meta-grid">
          <div className="cat-meta-box">
            <div className="cat-meta-label">Brand Name</div>
            <div className="cat-meta-value">{brand.name}</div>
          </div>
          <div className="cat-meta-box">
            <div className="cat-meta-label">URL Slug</div>
            <div className="cat-meta-value" style={{ color: '#ff5722' }}>
              /{brand.slug}
            </div>
          </div>
          <div className="cat-meta-box">
            <div className="cat-meta-label">Country / Origin</div>
            <div className="cat-meta-value">{brand.country || 'Not specified'}</div>
          </div>
          <div className="cat-meta-box">
            <div className="cat-meta-label">Official Website</div>
            <div className="cat-meta-value">
              {safeWebsiteUrl ? (
                <a
                  href={safeWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    color: '#ff5722',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  {brand.website} <ExternalLink size={12} />
                </a>
              ) : (
                'Not specified'
              )}
            </div>
          </div>
        </div>

        <div className="cat-meta-box">
          <div className="cat-meta-label">Brand Description</div>
          <p style={{ fontSize: '13px', color: '#374151', marginTop: '4px' }}>
            {brand.description || 'No description provided for this brand.'}
          </p>
        </div>
      </div>

      {/* Linked Products */}
      <div className="categories-table-card">
        <div
          style={{
            padding: '18px 20px',
            borderBottom: '1px solid #f3f4f6',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <h2 style={{ fontSize: '15px', fontWeight: 700 }}>
            Products under this Brand ({pagination.totalProducts})
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setAppliedSearch(search.trim());
            }}
            style={{ display: 'flex', gap: '8px', minWidth: '240px' }}
          >
            <div className="categories-search-box">
              <Search className="categories-search-icon" size={14} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products by SKU or name..."
                className="categories-search-input"
              />
              {(search || appliedSearch) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setAppliedSearch('');
                    setPage(1);
                  }}
                  className="categories-clear-btn"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="categories-table-scroll">
          <table className="categories-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Base MRP</th>
                <th>Sale Price</th>
                <th>Stock</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    No products linked to this brand yet.
                  </td>
                </tr>
              ) : (
                products.map((prod) => (
                  <tr key={prod._id}>
                    <td>
                      <Link
                        to={`/admin/products/edit/${prod._id}`}
                        style={{ fontWeight: 600, color: 'var(--text-dark)' }}
                      >
                        {prod.name}
                      </Link>
                    </td>
                    <td>
                      <span className="slug-pill">{prod.sku || 'â€”'}</span>
                    </td>
                    <td style={{ textDecoration: 'line-through', color: '#9ca3af' }}>
                      â‚¹{prod.regularPrice?.toLocaleString('en-IN')}
                    </td>
                    <td>
                      <strong>â‚¹{prod.salePrice?.toLocaleString('en-IN')}</strong>
                    </td>
                    <td>{prod.stock} units</td>
                    <td>
                      <span className={`cat-status-pill ${prod.isListed ? 'active' : 'inactive'}`}>
                        {prod.isListed ? 'ACTIVE' : 'DRAFT'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div className="categories-footer">
            <div className="categories-footer-left">
              Page <strong>{pagination.currentPage}</strong> of{' '}
              <strong>{pagination.totalPages}</strong> ({pagination.totalProducts} products)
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
                aria-label="Next page"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Modal */}
      {showDeleteModal && (
        <div
          className="block-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setShowDeleteModal(false);
          }}
        >
          <div className="block-modal-card" role="dialog" aria-modal="true">
            <div className="block-modal-icon">
              <Trash2 size={22} />
            </div>
            <h2>Delete {brand.name}?</h2>
            <p>This brand will be removed from the brand directory.</p>
            <div className="block-modal-actions">
              <button
                type="button"
                className="block-modal-cancel"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="block-modal-confirm"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
