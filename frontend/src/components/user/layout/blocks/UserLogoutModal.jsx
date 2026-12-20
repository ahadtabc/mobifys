// User Logout Confirmation Modal

import { LogOut } from 'lucide-react';

export default function UserLogoutModal({
  isOpen,
  isLoggingOut,
  onClose,
  onConfirm,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="account-logout-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isLoggingOut) {
          onClose();
        }
      }}
    >
      <div
        className="account-logout-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-logout-title"
        aria-describedby="account-logout-description"
      >
        <div className="account-logout-icon">
          <LogOut size={23} />
        </div>

        <h2 id="account-logout-title">Sign out?</h2>

        <p id="account-logout-description">Are you sure you want to sign out?</p>

        <div className="account-logout-actions">
          <button
            type="button"
            className="account-logout-cancel"
            onClick={onClose}
            disabled={isLoggingOut}
          >
            Cancel
          </button>

          <button
            type="button"
            className="account-logout-confirm"
            onClick={onConfirm}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  );
}
