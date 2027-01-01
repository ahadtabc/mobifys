// Category Details Page: displays category metadata and linked products
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, Trash2, ArrowLeft, Search, X, Ban, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import useAdminBreadcrumb from '@/components/admin/layout/useAdminBreadcrumb';
import '@/styles/adminConfirmModal.css';
import '@/styles/pages/admin/categories/CategoryDetailsPage.css';

export default function CategoryDetails() {
  // --- State ---
  const { id } = useParams();
  const navigate = useNavigate();

  const [category, setCategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [togglingBlock, setTogglingBlock] = useState(false);

  useAdminBreadcrumb(category?.name);

  // --- Effects ---
  useEffect(() => {
    let active = true;
    axiosInstance
      .get(`/admin/categories/${id}`, { params: { search: appliedSearch } })
      .then(({ data }) => {
        if (!active) return;
        setCategory(data.category);
        setProducts(data.products || []);
      })
      .catch((err) => {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load category');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, appliedSearch]);

  // --- Handlers ---
  const handleToggleBlock = async () => {
    if (!category || togglingBlock) return;
    try {
      setTogglingBlock(true);
      const { data } = await axiosInstance.patch(`/admin/categories/${id}/toggle-block`);
      setCategory((prev) => (prev ? { ...prev, isBlocked: data.category.isBlocked } : prev));
      toast.success(data.message);
      window.dispatchEvent(new Event('categories-updated'));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update block status');
    } finally {
      setTogglingBlock(false);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleting(true);
      const { data } = await axiosInstance.delete(`/admin/categories/${id}`);
      toast.success(data.message);
      navigate('/admin/categories');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  // --- Render ---
  if (loading) return <TimelessLoader section label="Loading category..." />;
  if (!category) return <div style={{ fontSize: '12px', color: '#dc2626' }}>Category not found.</div>;

  return (
    <div className="cat-details-page">
      {/* Header */}
      <div className="cat-details-top">
        <div>
          <div className="cat-details-title-group">
            <h1>{category.name}</h1>
            <span
              className={`cat-details-status-pill ${
                category.isBlocked ? 'blocked' : category.isListed ? 'active' : 'inactive'
              }`}
            >
              {category.isBlocked ? 'BLOCKED' : category.isListed ? 'ACTIVE' : 'INACTIVE'}
            </span>
          </div>
          <p className="cat-details-meta">
            Created {new Date(category.createdAt).toLocaleDateString('en-IN')} â€¢{' '}
            {category.productCount || 0} Items Linked
          </p>
        </div>

        <div className="cat-details-actions">
          <Link to="/admin/categories" className="btn-back-users">
            <ArrowLeft size={14} /> Back
          </Link>
          <button
            type="button"
            disabled={togglingBlock}
            onClick={handleToggleBlock}
            className={category.isBlocked ? 'btn-cat-unblock-outline' : 'btn-cat-delete-outline'}
          >
            {category.isBlocked ? <ShieldCheck size={14} /> : <Ban size={14} />}
            {togglingBlock
              ? 'Updating...'
              : category.isBlocked
                ? 'Unblock Category'
                : 'Block Category'}
          </button>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="btn-cat-delete-outline"
          >
            <Trash2 size={14} /> Delete Category
          </button>
          <Link to={`/admin/categories/edit/${category._id}`} className="btn-add-category">
            <Pencil size={14} /> Edit Category
          </Link>
        </div>
      </div>

      {/* Metadata */}
      <div className="cat-meta-card">
        <div className="cat-meta-grid">
          <div className="cat-meta-box">
            <div className="cat-meta-label">Category Name</div>
            <div className="cat-meta-value">{category.name}</div>
          </div>
          <div className="cat-meta-box">
            <div className="cat-meta-label">URL Taxonomy Slug</div>
            <div className="cat-meta-value" style={{ color: '#ff5722' }}>
              /{category.slug}
            </div>
          </div>
        </div>

        <div className="cat-meta-box">
          <div className="cat-meta-label">Storefront Description</div>
          <p style={{ fontSize: '13px', color: '#374151', marginTop: '4px' }}>
            {category.description || 'No description provided for this category.'}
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
            Products in this Category ({products.length})
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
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
                    No products linked to this category yet.
                  </td>
                </tr>
              ) : (
                products.map((prod) => (
                  <tr key={prod._id}>
                    <td>
                      <strong>{prod.name}</strong>
                    </td>
                    <td>
                      <span className="category-slug-pill">{prod.sku}</span>
                    </td>
                    <td style={{ textDecoration: 'line-through', color: '#9ca3af' }}>
                      â‚¹{prod.regularPrice?.toLocaleString('en-IN')}
                    </td>
                    <td>
                      <strong>â‚¹{prod.salePrice?.toLocaleString('en-IN')}</strong>
                    </td>
                    <td>{prod.stock} units</td>
                    <td>
                      <span className={`status-pill ${prod.isListed ? 'active' : 'blocked'}`}>
                        {prod.isListed ? 'ACTIVE' : 'DRAFT'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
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
            <h2>Delete {category.name}?</h2>
            <p>This category will be removed from the catalog.</p>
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
