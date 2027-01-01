// React Component: OtpVerifiedPanel â€” Displays an animated checkmark confirmation panel with...

import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import '@/styles/pages/user/auth/userAuth.css';

export default function OtpVerifiedPanel({
  title = 'OTP Verified!',
  badgeText = 'OTP Verified',
  message,
  countdownLabel = 'Redirecting',
  actionLabel = 'Continue',
  delaySeconds = 3,
  onContinue,
}) {
  // --- Component State & Hooks ---
  const [secondsLeft, setSecondsLeft] = useState(delaySeconds);
  const onContinueRef = useRef(onContinue);

  // --- Countdown Timer & Side Effects (useEffect) ---
  useEffect(() => {
    onContinueRef.current = onContinue;
  }, [onContinue]);

  useEffect(() => {
    if (secondsLeft <= 0) {
      onContinueRef.current?.();
      return undefined;
    }

    const timer = setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [secondsLeft]);

  // --- UI Render (JSX) ---
  return (
    <div className="verified-state-panel" role="status" aria-live="polite">
      <div className="user-auth-header" style={{ marginBottom: 0 }}>
        <div className="verified-ring-icon" aria-hidden="true">
          <svg className="verified-tick-svg" viewBox="0 0 24 24" fill="none">
            <path
              className="verified-tick-path"
              pathLength="1"
              d="M5.5 12.5l4.2 4.2L18.5 7.8"
            />
          </svg>
        </div>
        <span className="verified-status-pill">{badgeText}</span>
        <h1>{title}</h1>
        <p>{message}</p>
      </div>

      <div className="verified-countdown-box">
        <div className="verified-countdown-row">
          <span>{countdownLabel}</span>
          <span className="verified-seconds-badge">{secondsLeft}s</span>
        </div>
        <div className="verified-progress-track" aria-hidden="true">
          <div
            className="verified-progress-fill"
            style={{ animationDuration: `${delaySeconds}s` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => onContinueRef.current?.()}
        className="btn-user-submit"
      >
        {actionLabel}
        <ArrowRight size={16} />
      </button>
    </div>
  );
}
