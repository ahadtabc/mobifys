// React Page: User Profile (`ProfilePage.jsx`)

import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { User, Phone, Save, Upload, Trash2, Edit3, X } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import GoogleBadge from '@/components/common/GoogleBadge';
import TimelessLoader from '@/components/common/TimelessLoader';
import VerifiedBadge from '@/components/common/VerifiedBadge';
import ImagePreviewModal from '@/components/admin/modals/ImagePreviewModal';
import DeleteAccountSection from './components/DeleteAccountSection';
import { setUser } from '@/redux/slices/authSlice';
import {
  NAME_MAX_LENGTH,
  nameRules,
  normalizeText,
  optionalProfilePhoneRules,
  toastFirstFormError,
} from '@/utils/formValidation';
import './accountShared.css';

// --- Constants & Helpers ---
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

function getInitials(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U'
  );
}

export default function UserProfile() {
  // --- Component State & Hooks ---
  const authUser = useSelector((state) => state.auth.user);
  const [profile, setProfile] = useState(authUser || null);
  const [loading, setLoading] = useState(!authUser);
  const isGoogleUser = Boolean(profile?.isGoogleUser ?? authUser?.isGoogleUser);

  const [previewUrl, setPreviewUrl] = useState(authUser?.profileImage || '');
  const [imageFile, setImageFile] = useState(null);
  const [removeProfileImage, setRemoveProfileImage] = useState(false);
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [showRemoveImageModal, setShowRemoveImageModal] = useState(false);
  const [showSaveProfileModal, setShowSaveProfileModal] = useState(false);
  const [pendingProfileValues, setPendingProfileValues] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [isEditingPersonal, setIsEditingPersonal] = useState(false);

  const objectUrlRef = useRef('');
  const fileInputRef = useRef(null);

  const dispatch = useDispatch();

  const profileForm = useForm({
    defaultValues: {
      name: authUser?.name || '',
      phone: authUser?.phone || '',
    },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const { reset: resetProfileForm } = profileForm;

  const revokePreviewObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
    }
  };

  // --- Load Data on Mount (useEffect) ---
  useEffect(() => {
    let active = true;

    axiosInstance
      .get('/user/profile')
      .then(({ data }) => {
        if (!active) return;
        setProfile(data.user);
        dispatch(setUser(data.user));
        resetProfileForm({
          name: data.user.name || '',
          phone: data.user.phone || '',
        });
        setPreviewUrl(data.user.profileImage || '');
        setImageFile(null);
        setRemoveProfileImage(false);
      })
      .catch((err) => {
        if (active && !err?.isBlockedLogout) {
          toast.error(err.response?.data?.message || 'Failed to load profile');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      revokePreviewObjectUrl();
    };
  }, [dispatch, resetProfileForm]);

  useEffect(() => {
    if (!showRemoveImageModal && !showSaveProfileModal) return undefined;

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || savingProfile) return;
      if (showSaveProfileModal) {
        setShowSaveProfileModal(false);
      } else if (showRemoveImageModal) {
        setShowRemoveImageModal(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showRemoveImageModal, showSaveProfileModal, savingProfile]);

  const watchedName = useWatch({
    control: profileForm.control,
    name: 'name',
    defaultValue: profile?.name || '',
  });

  // --- Event Handlers (Clicks / Submits) ---
  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Only image files (JPG, PNG, WebP) are allowed');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Maximum image file size is 2MB');
      event.target.value = '';
      return;
    }

    revokePreviewObjectUrl();
    const nextObjectUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextObjectUrl;
    setImageFile(file);
    setPreviewUrl(nextObjectUrl);
    setRemoveProfileImage(false);
  };

  const handleRemoveImage = () => {
    revokePreviewObjectUrl();
    setImageFile(null);
    setPreviewUrl('');
    setRemoveProfileImage(true);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const onSaveProfileSubmit = (values) => {
    setPendingProfileValues(values);
    setShowSaveProfileModal(true);
  };

  const confirmSaveProfile = async () => {
    const values = pendingProfileValues || profileForm.getValues();
    try {
      setSavingProfile(true);
      const formData = new FormData();
      formData.append('name', normalizeText(values.name));
      formData.append('phone', (values.phone || '').trim());
      if (imageFile) {
        formData.append('profileImage', imageFile);
      }
      if (removeProfileImage) {
        formData.append('removeProfileImage', 'true');
      }

      const { data } = await axiosInstance.put('/user/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      revokePreviewObjectUrl();
      setImageFile(null);
      setRemoveProfileImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setPreviewUrl(data.user.profileImage || '');
      setProfile(data.user);
      dispatch(setUser(data.user));
      resetProfileForm({
        name: data.user.name || '',
        phone: data.user.phone || '',
      });
      setIsEditingPersonal(false);
      toast.success(data.message);
      setShowSaveProfileModal(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  // --- UI Render (JSX) ---
  if (loading) {
    return (
      <div className="account-page">
        <div className="account-card">
          <TimelessLoader section label="Loading your profile..." />
        </div>
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className="account-page">
      {/* Page Header */}
      <div className="account-page-header">
        <div>
          <h1>My Profile</h1>
          <p>Manage your profile photo and personal contact details.</p>
        </div>
      </div>

      {/* Bento Identity Hero */}
      <div className="account-card profile-bento-hero">
        <div className="account-identity-box profile-bento-identity">
          <div className="account-avatar-preview-wrap">
            {previewUrl ? (
              <button
                type="button"
                className="account-avatar-preview-btn"
                onClick={() => setShowImagePreview(true)}
                title="Click to preview image"
                aria-label="Preview profile image"
              >
                <img
                  src={previewUrl}
                  alt={watchedName || profile.name || 'User'}
                  referrerPolicy="no-referrer"
                  className="account-identity-avatar"
                />
              </button>
            ) : (
              <div className="account-identity-avatar">
                {getInitials(watchedName || profile.name)}
              </div>
            )}
            {previewUrl && (
              <button
                type="button"
                className="account-btn-remove-photo"
                onClick={() => setShowRemoveImageModal(true)}
                disabled={savingProfile}
                aria-label="Remove profile photo"
                title="Remove profile photo"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>

          <div className="account-identity-info">
            <div className="account-identity-name-row">
              <span className="account-identity-name">
                {watchedName || profile.name || 'Mobifys User'}
              </span>
              {isGoogleUser ? <GoogleBadge /> : <VerifiedBadge />}
            </div>
            <div className="account-identity-email">{profile.email}</div>
            <div className="account-avatar-upload-actions">
              <label className="account-btn-upload-photo">
                <Upload size={13} /> Upload New Photo
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </label>
              <span className="account-avatar-size-hint">JPG, PNG, or WebP • Max 2MB</span>
            </div>
          </div>
        </div>
      </div>

      {/* Personal Information Form */}
      <form
        onSubmit={profileForm.handleSubmit(onSaveProfileSubmit, toastFirstFormError)}
        className="account-card profile-personal-form"
        noValidate
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div>
            <h2>Personal Information</h2>
            <p className="account-card-sub">
              Update your name and personal contact details.
            </p>
          </div>
          {!isEditingPersonal && (
            <button
              type="button"
              className="btn-account-outline"
              onClick={() => setIsEditingPersonal(true)}
            >
              <Edit3 size={14} /> Edit
            </button>
          )}
        </div>

        {/* Editable Name & Phone Fields */}
        <div className="account-two-col">
          <div className="account-field">
            <label htmlFor="user-profile-name">Full Name *</label>
            <div
              className={`account-field-input ${
                profileForm.formState.errors.name ? 'has-error' : ''
              }`}
              style={!isEditingPersonal ? { backgroundColor: '#f9fafb' } : undefined}
            >
              <User className="account-field-icon" size={15} />
              <input
                id="user-profile-name"
                type="text"
                maxLength={NAME_MAX_LENGTH}
                placeholder="Enter your full name"
                readOnly={!isEditingPersonal}
                className="no-right-pad"
                style={!isEditingPersonal ? { cursor: 'default', color: '#4b5563' } : undefined}
                aria-invalid={Boolean(profileForm.formState.errors.name)}
                {...profileForm.register('name', nameRules('Name cannot be empty'))}
              />
            </div>
            {profileForm.formState.errors.name && (
              <p className="account-field-error">{profileForm.formState.errors.name.message}</p>
            )}
          </div>

          <div className="account-field">
            <label htmlFor="user-profile-phone">Phone Number</label>
            <div
              className={`account-field-input ${
                profileForm.formState.errors.phone ? 'has-error' : ''
              }`}
              style={!isEditingPersonal ? { backgroundColor: '#f9fafb' } : undefined}
            >
              <Phone className="account-field-icon" size={15} />
              <input
                id="user-profile-phone"
                type="tel"
                placeholder="Enter 10-digit mobile number"
                readOnly={!isEditingPersonal}
                className="no-right-pad"
                style={!isEditingPersonal ? { cursor: 'default', color: '#4b5563' } : undefined}
                aria-invalid={Boolean(profileForm.formState.errors.phone)}
                {...profileForm.register('phone', optionalProfilePhoneRules())}
              />
            </div>
            {profileForm.formState.errors.phone && (
              <p className="account-field-error">{profileForm.formState.errors.phone.message}</p>
            )}
          </div>
        </div>

        {(isEditingPersonal || imageFile || removeProfileImage) && (
          <div className="account-card-actions">
            {isEditingPersonal && (
              <button
                type="button"
                className="btn-account-outline"
                disabled={savingProfile}
                onClick={() => {
                  resetProfileForm({
                    name: profile.name || '',
                    phone: profile.phone || '',
                  });
                  setIsEditingPersonal(false);
                }}
              >
                <X size={14} /> Cancel
              </button>
            )}
            <button type="submit" disabled={savingProfile} className="btn-account-primary">
              <Save size={15} />
              {savingProfile ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        )}
      </form>

      {/* Confirmation Modal: Remove Profile Photo */}
      {showRemoveImageModal && (
        <div
          className="account-confirm-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setShowRemoveImageModal(false);
          }}
        >
          <div
            className="account-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-remove-photo-title"
          >
            <div className="account-confirm-icon">
              <Trash2 size={22} />
            </div>
            <h2 id="user-remove-photo-title">Remove photo?</h2>
            <p>Your profile photo will be removed when you save your changes.</p>
            <div className="account-confirm-actions">
              <button
                type="button"
                className="account-confirm-cancel"
                onClick={() => setShowRemoveImageModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="account-confirm-submit"
                onClick={() => {
                  handleRemoveImage();
                  setShowRemoveImageModal(false);
                }}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Save Profile Changes */}
      {showSaveProfileModal && (
        <div
          className="account-confirm-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget && !savingProfile) {
              setShowSaveProfileModal(false);
            }
          }}
        >
          <div
            className="account-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-save-profile-title"
            aria-describedby="user-save-profile-description"
          >
            <div className="account-confirm-icon">
              <Save size={22} />
            </div>
            <h2 id="user-save-profile-title">Save changes?</h2>
            <p id="user-save-profile-description">Save your updated profile information?</p>
            <div className="account-confirm-actions">
              <button
                type="button"
                className="account-confirm-cancel"
                onClick={() => setShowSaveProfileModal(false)}
                disabled={savingProfile}
              >
                Cancel
              </button>
              <button
                type="button"
                className="account-confirm-submit"
                onClick={confirmSaveProfile}
                disabled={savingProfile}
              >
                {savingProfile ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Full-Size Avatar Lightbox Preview Modal */}
      <ImagePreviewModal
        imageUrl={showImagePreview ? previewUrl : ''}
        title={watchedName || profile.name || 'My Profile'}
        subtitle={profile.email}
        onClose={() => setShowImagePreview(false)}
      />

      <DeleteAccountSection />
    </div>
  );
}
