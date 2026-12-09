import { useState } from 'react';

const getInitials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

/**
 * Renders a user's profile avatar with graceful initials fallback and
 * optional click-to-preview trigger when an image is available.
 */
export default function UserAvatar({ user, size = 'sm', onPreview }) {
  const [failedSrc, setFailedSrc] = useState('');

  const profileImage = user?.profileImage || '';
  const hasImage = Boolean(profileImage && failedSrc !== profileImage);
  const initials = getInitials(user?.name);
  const isLarge = size === 'lg';

  if (hasImage) {
    return (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onPreview?.(user);
        }}
        className={isLarge ? 'details-avatar-btn' : 'user-avatar-btn'}
        title="Click to preview image"
        aria-label={`Preview ${user?.name || 'user'} profile image`}
      >
        <img
          src={profileImage}
          alt={user?.name || 'User'}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(profileImage)}
          className={isLarge ? 'details-avatar-lg-img' : 'user-avatar-img'}
        />
      </button>
    );
  }

  return (
    <div className={isLarge ? 'details-avatar-lg' : 'user-avatar-initials'}>
      {initials}
    </div>
  );
}
