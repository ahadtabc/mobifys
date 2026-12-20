// Change Password Card: password update form with strength checklist and visibility toggles

import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import {
  PASSWORD_MAX_LENGTH,
  confirmPasswordRules,
  strongPasswordRules,
  toastFirstFormError,
} from '@/utils/formValidation';

export default function ChangePasswordCard({
  passwordForm,
  passwordChecks,
  onChangePassword,
}) {
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const { hasMinMaxLen, hasUpperLower, hasNumber, hasSymbol } = passwordChecks;

  return (
    <form
      onSubmit={passwordForm.handleSubmit(onChangePassword, toastFirstFormError)}
      className="account-card"
      noValidate
    >
      <div>
        <h2>Security &amp; Password</h2>
        <p className="account-card-sub">
          Update your account password to keep your Mobifys profile protected.
        </p>
      </div>

      <div className="account-field">
        <label htmlFor="user-current-password">Current Password</label>
        <div
          className={`account-field-input ${
            passwordForm.formState.errors.currentPassword ? 'has-error' : ''
          }`}
        >
          <Lock className="account-field-icon" size={15} />
          <input
            id="user-current-password"
            type={showCurrentPassword ? 'text' : 'password'}
            placeholder="Enter current password"
            aria-invalid={Boolean(passwordForm.formState.errors.currentPassword)}
            {...passwordForm.register('currentPassword', {
              required: 'Current password is required',
            })}
          />
          <button
            type="button"
            onClick={() => setShowCurrentPassword((visible) => !visible)}
            className="account-eye-btn"
            aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
          >
            {showCurrentPassword ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
        {passwordForm.formState.errors.currentPassword && (
          <p className="account-field-error">
            {passwordForm.formState.errors.currentPassword.message}
          </p>
        )}
      </div>

      <div className="account-two-col">
        <div className="account-field">
          <label htmlFor="user-new-password">New Password</label>
          <div
            className={`account-field-input ${
              passwordForm.formState.errors.newPassword ? 'has-error' : ''
            }`}
          >
            <Lock className="account-field-icon" size={15} />
            <input
              id="user-new-password"
              type={showNewPassword ? 'text' : 'password'}
              maxLength={PASSWORD_MAX_LENGTH}
              placeholder="Enter new password (min. 8 characters)"
              aria-invalid={Boolean(passwordForm.formState.errors.newPassword)}
              {...passwordForm.register('newPassword', {
                ...strongPasswordRules('New password is required'),
                onChange: () => {
                  if (passwordForm.getValues('confirmPassword')) {
                    void passwordForm.trigger('confirmPassword');
                  }
                },
              })}
            />
            <button
              type="button"
              onClick={() => setShowNewPassword((visible) => !visible)}
              className="account-eye-btn"
              aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
            >
              {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <div className="account-password-rules-row">
            <span className={hasMinMaxLen ? 'met' : ''}>• 8–64 chars</span>
            <span className={hasUpperLower ? 'met' : ''}>• Upper &amp; lower</span>
            <span className={hasNumber ? 'met' : ''}>• Number</span>
            <span className={hasSymbol ? 'met' : ''}>• Special char</span>
          </div>
          {passwordForm.formState.errors.newPassword && (
            <p className="account-field-error">
              {passwordForm.formState.errors.newPassword.message}
            </p>
          )}
        </div>

        <div className="account-field">
          <label htmlFor="user-confirm-password">Confirm New Password</label>
          <div
            className={`account-field-input ${
              passwordForm.formState.errors.confirmPassword ? 'has-error' : ''
            }`}
          >
            <Lock className="account-field-icon" size={15} />
            <input
              id="user-confirm-password"
              type={showConfirmPassword ? 'text' : 'password'}
              maxLength={PASSWORD_MAX_LENGTH}
              placeholder="Re-enter new password"
              aria-invalid={Boolean(passwordForm.formState.errors.confirmPassword)}
              {...passwordForm.register(
                'confirmPassword',
                confirmPasswordRules(
                  () => passwordForm.getValues('newPassword'),
                  'Please confirm your new password'
                )
              )}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((visible) => !visible)}
              className="account-eye-btn"
              aria-label={
                showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
              }
            >
              {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          {passwordForm.formState.errors.confirmPassword && (
            <p className="account-field-error">
              {passwordForm.formState.errors.confirmPassword.message}
            </p>
          )}
        </div>
      </div>

      <div className="account-card-actions">
        <button
          type="submit"
          disabled={passwordForm.formState.isSubmitting}
          className="btn-account-dark"
        >
          <Lock size={15} />
          {passwordForm.formState.isSubmitting ? 'Updating...' : 'Update Password'}
        </button>
      </div>
    </form>
  );
}
