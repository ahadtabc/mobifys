// Displays all of the logged-in user's saved delivery addresses and lets them

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Edit3, Trash2, CheckCircle2, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import '@/styles/pages/user/account/accountShared.css';
import '@/styles/pages/user/account/addresses/ManageAddressesPage.css';

export default function ManageAddresses() {
  // --- Component State & Helpers ---
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAddresses = async () => {
    const { data } = await axiosInstance.get('/user/addresses');
    setAddresses(data.addresses);
  };

  // --- Load Data on Mount & Keyboard Listeners (useEffect) ---
  useEffect(() => {
    let active = true;
    axiosInstance
      .get('/user/addresses')
      .then(({ data }) => {
        if (active) setAddresses(data.addresses);
      })
      .catch((err) => {
        if (active && !err?.isBlockedLogout) toast.error('Failed to load addresses');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!deleteTarget) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !deleting) {
        setDeleteTarget(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [deleteTarget, deleting]);

  // --- Event Handlers (Clicks / Actions) ---
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const { data } = await axiosInstance.delete(`/user/addresses/${deleteTarget._id}`);
      toast.success(data.message);
      setDeleteTarget(null);
      window.dispatchEvent(new Event('addresses-updated'));
      await fetchAddresses().catch(() => {});
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  const handleSetDefault = async (addr) => {
    try {
      const { data } = await axiosInstance.put(`/user/addresses/${addr._id}`, {
        isDefault: true,
      });
      toast.success(data.message);
      window.dispatchEvent(new Event('addresses-updated'));
      fetchAddresses();
    } catch {
      toast.error('Could not set default address');
    }
  };

  // --- UI Render (JSX) ---
  return (
    <div className="account-page">
      <div className="account-page-header">
        <div>
          <h1>Delivery Addresses</h1>
          <p>Add, edit, or remove your saved delivery destinations.</p>
        </div>

        <Link to="/profile/addresses/new" className="btn-add-address">
          <Plus size={15} /> Add New Address
        </Link>
      </div>

      {loading ? (
        <div className="account-card">
          <TimelessLoader section label="Loading saved addresses..." />
        </div>
      ) : addresses.length === 0 ? (
        <div className="addresses-empty-card">
          <div className="addresses-empty-icon">
            <MapPin size={22} />
          </div>
          <h2>No saved addresses yet</h2>
          <p>Add a delivery address for faster checkout across India.</p>
          <Link to="/profile/addresses/new" className="btn-add-address">
            <Plus size={15} /> Add Your First Address
          </Link>
        </div>
      ) : (
        <div className="addresses-grid">
          {addresses.map((addr) => (
            <div
              key={addr._id}
              className={addr.isDefault ? 'address-card is-default' : 'address-card'}
            >
              <div>
                <div className="address-card-badges">
                  <span className="label-badge">{addr.label}</span>
                  {addr.isDefault && (
                    <span className="default-node-badge">Default</span>
                  )}
                </div>

                {addr.recipientName && (
                  <div className="address-recipient-name">{addr.recipientName}</div>
                )}

                <div className="address-street">
                  {[addr.address, addr.street].filter(Boolean).join(', ')}
                </div>
                <div className="address-city-pin">
                  {[addr.city, addr.state].filter(Boolean).join(', ')} â€” {addr.pin}
                </div>
                <div className="address-phone">Phone: {addr.phone}</div>
              </div>

              <div className="address-card-footer">
                <div className="address-card-actions">
                  <Link to={`/profile/addresses/edit/${addr._id}`} className="btn-addr-edit">
                    <Edit3 size={14} /> Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(addr)}
                    title="Delete address"
                    aria-label={`Delete ${addr.label} address`}
                    className="btn-addr-delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {addr.isDefault ? (
                  <span className="address-default-status">
                    <CheckCircle2 size={14} /> Active Default
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSetDefault(addr)}
                    className="btn-set-default"
                  >
                    Set as Default
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {deleteTarget && (
        <div
          className="account-confirm-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget && !deleting) {
              setDeleteTarget(null);
            }
          }}
        >
          <div
            className="account-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-address-title"
            aria-describedby="delete-address-description"
          >
            <div className="account-confirm-icon">
              <Trash2 size={22} />
            </div>
            <h2 id="delete-address-title">Delete address?</h2>
            <p id="delete-address-description">
              Remove your <strong>{deleteTarget.label}</strong> address (
              {[deleteTarget.address, deleteTarget.city].filter(Boolean).join(', ')})?
            </p>
            <div className="account-confirm-actions">
              <button
                type="button"
                className="account-confirm-cancel"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="account-confirm-submit"
                onClick={confirmDelete}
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
