// Email Change Modal: 2-step OTP verification modal for updating account email

import { Controller } from 'react-hook-form';
import { CheckCircle2, Mail, X } from 'lucide-react';
import OtpInput from '@/components/common/OtpInput';
import TimelessLoader from '@/components/common/TimelessLoader';
import { EMAIL_MAX_LENGTH, emailRules, toastFirstFormError } from '@/utils/formValidation';

export default function EmailChangeModal({
  isOpen,
  currentEmail,
  currentEmailVerified,
  emailLoading,
  currentEmailForm,
  currentEmailOtpSent,
  setCurrentEmailOtpSent,
  currentEmailOtp,
  setCurrentEmailOtp,
  onSendCurrentEmailOtp,
  onVerifyCurrentEmail,
  newEmailForm,
  emailOtpSent,
  setEmailOtpSent,
  emailOtp,
  setEmailOtp,
  onSendEmailOtp,
  onVerifyEmailChange,
  onRestartEmailChange,
  onClose,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="account-confirm-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="account-email-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="email-verify-modal-title"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={emailLoading}
          className="account-email-modal-close"
          aria-label="Close email verification modal"
        >
          <X size={16} />
        </button>

        <div className="account-email-modal-icon">
          <Mail size={20} />
        </div>

        <div className="account-email-modal-title-row">
          <span className="account-email-step-badge">
            Step {currentEmailVerified ? 2 : 1} of 2
          </span>
          <h3 id="email-verify-modal-title">
            {currentEmailVerified ? 'Verify New Email' : 'Verify Current Email'}
          </h3>
        </div>

        <p className="account-email-modal-desc">
          {currentEmailVerified ? (
            'Enter your new email address and confirm the 6-digit OTP sent to it.'
          ) : (
            <>
              Confirm ownership of <strong>{currentEmail}</strong> before entering a new email
              address.
            </>
          )}
        </p>

        {!currentEmailVerified ? (
          <form
            onSubmit={currentEmailForm.handleSubmit(
              onSendCurrentEmailOtp,
              toastFirstFormError
            )}
            className="account-email-modal-form"
            noValidate
          >
            <div>
              <label htmlFor="user-current-email-verify" className="account-email-modal-label">
                Current Registered Email
              </label>
              <Controller
                name="currentEmail"
                control={currentEmailForm.control}
                rules={emailRules('Enter your current registered email address')}
                render={({ field }) => (
                  <input
                    id="user-current-email-verify"
                    type="email"
                    maxLength={EMAIL_MAX_LENGTH}
                    value={field.value}
                    onChange={(e) => {
                      field.onChange(e.target.value);
                      if (currentEmailOtpSent) {
                        setCurrentEmailOtpSent(false);
                        setCurrentEmailOtp('');
                      }
                    }}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    placeholder="Enter your current registered email"
                    className={`account-email-input account-email-input-full ${
                      currentEmailForm.formState.errors.currentEmail ? 'has-error' : ''
                    }`}
                    disabled={emailLoading}
                    aria-invalid={Boolean(currentEmailForm.formState.errors.currentEmail)}
                  />
                )}
              />
              {currentEmailForm.formState.errors.currentEmail && (
                <p className="account-field-error">
                  {currentEmailForm.formState.errors.currentEmail.message}
                </p>
              )}
            </div>

            {currentEmailOtpSent && (
              <div className="account-email-modal-otp-box">
                <div className="account-email-modal-otp-head">
                  <span>6-Digit OTP</span>
                  <button
                    type="button"
                    onClick={currentEmailForm.handleSubmit(
                      onSendCurrentEmailOtp,
                      toastFirstFormError
                    )}
                    disabled={emailLoading}
                    className="account-email-resend-btn"
                  >
                    Resend
                  </button>
                </div>
                <OtpInput
                  value={currentEmailOtp}
                  onChange={setCurrentEmailOtp}
                  disabled={emailLoading}
                  label="Current email 6-digit OTP"
                />
              </div>
            )}

            <div className="account-email-modal-actions">
              <button
                type="button"
                onClick={onClose}
                disabled={emailLoading}
                className="account-confirm-cancel"
              >
                Cancel
              </button>
              {!currentEmailOtpSent ? (
                <button
                  type="submit"
                  disabled={emailLoading}
                  className="btn-account-dark"
                >
                  {emailLoading ? (
                    <TimelessLoader inline size="xs" tone="light" label="Sending..." />
                  ) : (
                    'Send Verification OTP'
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onVerifyCurrentEmail}
                  disabled={emailLoading || currentEmailOtp.length !== 6}
                  className="btn-account-primary"
                >
                  {emailLoading ? (
                    <TimelessLoader inline size="xs" tone="light" label="Verifying..." />
                  ) : (
                    'Verify Current Email'
                  )}
                </button>
              )}
            </div>
          </form>
        ) : (
          <form
            onSubmit={newEmailForm.handleSubmit(onSendEmailOtp, toastFirstFormError)}
            className="account-email-modal-form"
            noValidate
          >
            <div className="account-email-verified-banner">
              <span className="account-email-verified-status">
                <CheckCircle2 size={15} />
                Current email verified ({currentEmail})
              </span>
            </div>

            <div>
              <label htmlFor="user-new-email-verify" className="account-email-modal-label">
                New Email Address
              </label>
              <Controller
                name="newEmail"
                control={newEmailForm.control}
                rules={emailRules('Enter the new email address')}
                render={({ field }) => (
                  <input
                    id="user-new-email-verify"
                    type="email"
                    maxLength={EMAIL_MAX_LENGTH}
                    value={field.value}
                    onChange={(e) => {
                      field.onChange(e.target.value);
                      if (emailOtpSent) {
                        setEmailOtpSent(false);
                        setEmailOtp('');
                      }
                    }}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    placeholder="Enter new email address"
                    className={`account-email-input account-email-input-full ${
                      newEmailForm.formState.errors.newEmail ? 'has-error' : ''
                    }`}
                    disabled={emailLoading}
                    aria-invalid={Boolean(newEmailForm.formState.errors.newEmail)}
                  />
                )}
              />
              {newEmailForm.formState.errors.newEmail && (
                <p className="account-field-error">
                  {newEmailForm.formState.errors.newEmail.message}
                </p>
              )}
            </div>

            {emailOtpSent && (
              <div className="account-email-modal-otp-box">
                <div className="account-email-modal-otp-head">
                  <span>6-Digit OTP</span>
                  <button
                    type="button"
                    onClick={newEmailForm.handleSubmit(onSendEmailOtp, toastFirstFormError)}
                    disabled={emailLoading}
                    className="account-email-resend-btn"
                  >
                    Resend
                  </button>
                </div>
                <OtpInput
                  value={emailOtp}
                  onChange={setEmailOtp}
                  disabled={emailLoading}
                  label="New email 6-digit OTP"
                />
              </div>
            )}

            <div className="account-email-modal-actions">
              <button
                type="button"
                onClick={onRestartEmailChange}
                disabled={emailLoading}
                className="account-confirm-cancel"
              >
                Back
              </button>
              {!emailOtpSent ? (
                <button
                  type="submit"
                  disabled={emailLoading}
                  className="btn-account-dark"
                >
                  {emailLoading ? (
                    <TimelessLoader inline size="xs" tone="light" label="Sending..." />
                  ) : (
                    'Send Verification OTP'
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onVerifyEmailChange}
                  disabled={emailLoading || emailOtp.length !== 6}
                  className="btn-account-primary"
                >
                  {emailLoading ? (
                    <TimelessLoader inline size="xs" tone="light" label="Updating..." />
                  ) : (
                    'Verify & Update Email'
                  )}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
