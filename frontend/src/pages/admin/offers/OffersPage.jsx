// Admin OffersPage: create, toggle, and delete Product & Category offers

import { useEffect, useState } from 'react';
import { Plus, Trash2, Power, Tag } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';

export default function OffersPage() {
  const [offers, setOffers] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    type: 'PRODUCT',
    productId: '',
    categoryId: '',
    discountPercentage: '',
    startDate: '',
    endDate: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [offersRes, prodRes, catRes] = await Promise.all([
        axiosInstance.get('/admin/offers'),
        axiosInstance.get('/admin/products?limit=200'),
        axiosInstance.get('/admin/categories?limit=200'),
      ]);
      setOffers(offersRes.data.offers || []);
      setProducts(prodRes.data.products || []);
      setCategories(catRes.data.categories || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load offers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateOffer = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Enter an offer title');
    if (form.type === 'PRODUCT' && !form.productId) {
      return toast.error('Select a product');
    }
    if (form.type === 'CATEGORY' && !form.categoryId) {
      return toast.error('Select a category');
    }

    try {
      setSaving(true);
      const { data } = await axiosInstance.post('/admin/offers', form);
      toast.success(data.message || 'Offer created');
      setForm({
        title: '',
        type: 'PRODUCT',
        productId: '',
        categoryId: '',
        discountPercentage: '',
        startDate: '',
        endDate: '',
      });
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create offer');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id) => {
    try {
      const { data } = await axiosInstance.patch(`/admin/offers/${id}/toggle`);
      toast.success(data.message || 'Offer updated');
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update offer');
    }
  };

  const handleDelete = async (id) => {
    try {
      await axiosInstance.delete(`/admin/offers/${id}`);
      toast.success('Offer deleted');
      setOffers((prev) => prev.filter((o) => o._id !== id));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete offer');
    }
  };

  if (loading) {
    return <TimelessLoader section label="Loading offers..." />;
  }

  return (
    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Tag size={22} color="#ff5722" />
        <div>
          <h1 style={{ margin: 0, fontSize: '20px' }}>Offers Management</h1>
          <p style={{ margin: 0, fontSize: '13px', color: '#6b7280' }}>
            Create Product or Category offers. Largest active discount applies automatically.
          </p>
        </div>
      </div>

      {/* Create Offer Form */}
      <form
        onSubmit={handleCreateOffer}
        style={{
          background: '#fff',
          border: '1px solid #e5e7eb',
          borderRadius: '12px',
          padding: '16px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: '12px',
          alignItems: 'end',
        }}
      >
        <div>
          <label style={{ fontSize: '12px', fontWeight: 600 }}>Offer Title</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Robotics Fest 20%"
            style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
            required
          />
        </div>

        <div>
          <label style={{ fontSize: '12px', fontWeight: 600 }}>Offer Type</label>
          <select
            value={form.type}
            onChange={(e) =>
              setForm({ ...form, type: e.target.value, productId: '', categoryId: '' })
            }
            style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
          >
            <option value="PRODUCT">Product Offer</option>
            <option value="CATEGORY">Category Offer</option>
          </select>
        </div>

        {form.type === 'PRODUCT' ? (
          <div>
            <label style={{ fontSize: '12px', fontWeight: 600 }}>Product</label>
            <select
              value={form.productId}
              onChange={(e) => setForm({ ...form, productId: e.target.value })}
              style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              required
            >
              <option value="">Select Product</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label style={{ fontSize: '12px', fontWeight: 600 }}>Category</label>
            <select
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              required
            >
              <option value="">Select Category</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label style={{ fontSize: '12px', fontWeight: 600 }}>Discount (%)</label>
          <input
            type="number"
            min={1}
            max={90}
            value={form.discountPercentage}
            onChange={(e) => setForm({ ...form, discountPercentage: e.target.value })}
            placeholder="1 - 90"
            style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
            required
          />
        </div>

        <div>
          <label style={{ fontSize: '12px', fontWeight: 600 }}>Start Date</label>
          <input
            type="date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
            required
          />
        </div>

        <div>
          <label style={{ fontSize: '12px', fontWeight: 600 }}>End Date</label>
          <input
            type="date"
            value={form.endDate}
            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
            required
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          style={{
            padding: '9px 14px',
            borderRadius: '8px',
            border: 'none',
            background: '#ff5722',
            color: '#fff',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
          }}
        >
          <Plus size={15} /> {saving ? 'Saving...' : 'Create Offer'}
        </button>
      </form>

      {/* Offers Table */}
      <div
        style={{
          background: '#fff',
          border: '1px solid #e5e7eb',
          borderRadius: '12px',
          overflowX: 'auto',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: '#f9fafb', textAlign: 'left', borderBottom: '1px solid #e5e7eb' }}>
              <th style={{ padding: '12px' }}>Title</th>
              <th style={{ padding: '12px' }}>Type</th>
              <th style={{ padding: '12px' }}>Target</th>
              <th style={{ padding: '12px' }}>Discount</th>
              <th style={{ padding: '12px' }}>Validity</th>
              <th style={{ padding: '12px' }}>Status</th>
              <th style={{ padding: '12px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {offers.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '20px', textAlign: 'center', color: '#6b7280' }}>
                  No offers created yet.
                </td>
              </tr>
            ) : (
              offers.map((offer) => (
                <tr key={offer._id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{offer.title}</td>
                  <td style={{ padding: '12px' }}>{offer.type}</td>
                  <td style={{ padding: '12px' }}>
                    {offer.type === 'PRODUCT' ? offer.product?.name : offer.category?.name}
                  </td>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#16a34a' }}>
                    {offer.discountPercentage}% OFF
                  </td>
                  <td style={{ padding: '12px', color: '#6b7280' }}>
                    {new Date(offer.startDate).toLocaleDateString('en-IN')} –{' '}
                    {new Date(offer.endDate).toLocaleDateString('en-IN')}
                  </td>
                  <td style={{ padding: '12px' }}>
                    <span
                      style={{
                        padding: '3px 8px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 600,
                        background: offer.isActive ? '#dcfce7' : '#fee2e2',
                        color: offer.isActive ? '#166534' : '#991b1b',
                      }}
                    >
                      {offer.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td style={{ padding: '12px', display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => handleToggle(offer._id)}
                      title="Toggle Status"
                      style={{ padding: '6px', borderRadius: '6px', border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer' }}
                    >
                      <Power size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(offer._id)}
                      title="Delete Offer"
                      style={{ padding: '6px', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', cursor: 'pointer' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}