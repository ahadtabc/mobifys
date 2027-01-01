// their avatar, account status, contact details, wallet balance, and saved

import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Ban, CheckCircle, MapPin, Mail, Phone, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import BlockConfirmModal from '@/components/admin/modals/BlockConfirmModal';
import ImagePreviewModal from '@/components/admin/modals/ImagePreviewModal';
import TimelessLoader from '@/components/common/TimelessLoader';
import useAdminBreadcrumb from '@/components/admin/layout/useAdminBreadcrumb';
import UserAvatar from './UserAvatar';
import '@/styles/adminConfirmModal.css';
import '@/styles/pages/admin/users/UserDetailsPage.css';

export default function UserDetails() {
  // --- Component State & Hooks ---
  const { id } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useAdminBreadcrumb(user?.name || user?.email);

  // --- Load Data on Mount (useEffect) ---
  const loadDetails = useCallback(async () => {
    const { data } = await axiosInstance.get(`/admin/users/${id}`);
    return data;
  }, [id]);

  useEffect(() => {
    let active = true;
    loadDetails()
      .then((data) => {
        if (!active) return;
        setUser(data.user);
        setAddresses(data.addresses);
      })
      .catch((err) => {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to fetch user details');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadDetails]);

  // --- Event Handlers (Clicks / Submits) ---
  const handleToggleBlock = async () => {
    try {
      setActionLoading(true);
      const { data } = await axiosInstance.patch(`/admin/users/${id}/toggle-block`);
      toast.success(data.message);
      setShowModal(false);
      const refreshed = await loadDetails().catch(() => null);
      if (refreshed) {
        setUser(refreshed.user);
        setAddresses(refreshed.addresses);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    try {
      setActionLoading(true);
      const { data } = await axiosInstance.delete(`/admin/users/${id}`);
      toast.success(data.message || 'User moved to Trash');
      setShowDeleteModal(false);
      navigate('/admin/users');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete user');
    } finally {
      setActionLoading(false);
    }
  };

  // --- UI Render (JSX) ---
  if (loading) return <TimelessLoader section label="Loading profile..." />;
  if (!user) return <div style={{ fontSize: '12px', color: '#dc2626' }}>User not found.</div>;

  return (
    <div className="user-details-page">
      <div className="details-header-card">
        <div className="details-identity">
          <UserAvatar user={user} size="lg" onPreview={() => setPreviewOpen(true)} />
          <div>
            <div className="details-name-row">
              <h1>{user.name}</h1>
              <span className={`status-pill ${user.isBlocked ? 'blocked' : 'active'}`}>
                {user.isBlocked ? 'Blocked' : 'Active'}
              </span>
            </div>
            <p className="details-meta">
              Referral Code: <strong>{user.referralCode}</strong> â€¢ Joined{' '}
              {new Date(user.createdAt).toLocaleDateString('en-IN')}
            </p>
          </div>
        </div>

        <div className="details-header-actions">
          <Link to="/admin/users" className="btn-back-users">
            <ArrowLeft size={14} /> Back to Users
          </Link>
          <button
            onClick={() => setShowModal(true)}
            className={`btn-toggle-status ${user.isBlocked ? 'unblock' : 'block'}`}
          >
            {user.isBlocked ? <CheckCircle size={14} /> : <Ban size={14} />}
            {user.isBlocked ? 'Unblock User' : 'Block User'}
          </button>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="btn-delete-user"
          >
            <Trash2 size={14} />
            Delete User
          </button>
        </div>
      </div>

      <div className="details-grid">
        <div className="info-card">
          <h2>Contact & Wallet Info</h2>
          <div className="contact-row">
            <Mail size={14} /> {user.email}
          </div>
          <div className="contact-row">
            <Phone size={14} /> {user.phone || 'Not provided'}
          </div>
          <div className="wallet-summary-row">
            <span>Wallet Balance:</span>
            <strong className="wallet-text">
              â‚¹{(user.walletBalance || 0).toLocaleString('en-IN')}
            </strong>
          </div>
        </div>

        <div className="info-card">
          <h2>Saved Addresses ({addresses.length})</h2>
          {addresses.length === 0 ? (
            <p style={{ fontSize: '12px', color: '#9ca3af' }}>No saved addresses yet.</p>
          ) : (
            addresses.map((addr) => (
              <div key={addr._id} className="address-item-box">
                <div className="address-label-row">
                  <MapPin size={13} color="#ff5722" /> {addr.label}
                  {addr.isDefault && <span className="default-tag">Default</span>}
                </div>
                <p style={{ color: '#4b5563' }}>
                  {[addr.address, addr.street, addr.city, addr.state].filter(Boolean).join(', ')} - {addr.pin}
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      <BlockConfirmModal
        user={showModal ? user : null}
        loading={actionLoading}
        onClose={() => setShowModal(false)}
        onConfirm={handleToggleBlock}
      />

      {showDeleteModal && (
        <div
          className="block-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !actionLoading) setShowDeleteModal(false);
          }}
        >
          <div className="block-modal-card" role="dialog" aria-modal="true">
            <div className="block-modal-icon">
              <Trash2 size={22} />
            </div>
            <h2>Move {user.name} to Trash?</h2>
            <p>
              The account will be deactivated and recoverable from Trash for 30 days.
            </p>
            <div className="block-modal-actions">
              <button
                type="button"
                className="block-modal-cancel"
                onClick={() => setShowDeleteModal(false)}
                disabled={actionLoading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="block-modal-confirm"
                onClick={handleDeleteUser}
                disabled={actionLoading}
              >
                {actionLoading ? 'Deleting...' : 'Move to Trash'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ImagePreviewModal
        imageUrl={previewOpen ? user.profileImage : ''}
        title={user.name}
        subtitle={user.email}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}
