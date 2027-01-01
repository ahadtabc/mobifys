// Renders the user Sign In page with email/password validation, "Remember me",

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useForm, useWatch } from 'react-hook-form';
import { Mail, Lock, Eye, EyeOff, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance, { API_BASE_URL } from '@/api/axiosInstance';
import { setUser } from '@/redux/slices/authSlice';
import TimelessLoader from '@/components/common/TimelessLoader';
import {
  emailRules,
  minLengthPasswordRules,
  toastAuthError,
  toastFirstFormError,
} from '@/utils/formValidation';
import { SplitStudioBotPanel } from './LoginMascots';
import { useBgParticles } from '@/utils/useBgParticles';
import '@/styles/pages/user/auth/LoginPage.css';

export default function UserLogin() {
  // --- Component State, Hooks & Form Setup ---
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const stageRef = useRef(null);
  const rafRef = useRef(0);
  const { particleHandlers } = useBgParticles(stageRef);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const watchedEmail = useWatch({ control, name: 'email', defaultValue: '' });
  const watchedRemember = useWatch({ control, name: 'rememberMe', defaultValue: false });

  // --- Load Data / Side Effects (useEffect) ---
  useEffect(() => {
    const error = searchParams.get('error');
    if (error === 'sso_failed') {
      toast.error('Google sign-in failed or your account is blocked.', {
        id: 'google-sso-failed',
      });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  // --- Event Handlers (Mouse Tracking, Submit & SSO) ---
  const handleStageMouseMove = (event) => {
    const stageEl = stageRef.current;
    if (!stageEl || focusedField === 'email') return;

    const rect = stageEl.getBoundingClientRect();
    const normX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const normY = ((event.clientY - rect.top) / rect.height) * 2 - 1;

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(() => {
      stageEl.style.setProperty('--look-x', Math.max(-1, Math.min(1, normX)).toFixed(3));
      stageEl.style.setProperty('--look-y', Math.max(-1, Math.min(1, normY)).toFixed(3));
    });
  };

  const handleStageMouseLeave = () => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    stageEl.style.setProperty('--look-x', '0');
    stageEl.style.setProperty('--look-y', '0');
  };

  const onSubmit = async (values) => {
    const cleanEmail = values.email.trim();
    try {
      const { data } = await axiosInstance.post('/user/auth/login', {
        email: cleanEmail,
        password: values.password,
        rememberMe: values.rememberMe,
      });

      dispatch(setUser(data.user));
      toast.success(data.message);
      navigate('/', { replace: true });
    } catch (err) {
      if (err.response?.data?.needsVerification) {
        toast.error(err.response.data.message);
        navigate('/verify-otp', {
          state: {
            email: cleanEmail,
            purpose: err.response.data.purpose || 'signup',
          },
        });
      } else {
        toastAuthError(err, 'Sign in failed');
      }
    }
  };

  const handleGoogleSSO = () => {
    window.location.replace(`${API_BASE_URL}/user/auth/google`);
  };

  let mascotMood = 'idle';
  if (isSubmitting) {
    mascotMood = 'happy';
  } else if (focusedField === 'password') {
    mascotMood = showPassword ? 'peek' : 'privacy';
  } else if (focusedField === 'email') {
    mascotMood = 'typing';
  } else if (errors.email || errors.password) {
    mascotMood = 'error';
  }

  const emailRegister = register('email', emailRules());
  const passwordRegister = register('password', minLengthPasswordRules());

  const emailLookX = Math.min((watchedEmail?.length || 0) / 26, 1) * 1.4 - 0.7;
  const cardTrackStyle =
    focusedField === 'email'
      ? { '--look-x': emailLookX.toFixed(3), '--look-y': '0.35' }
      : undefined;

  // --- UI Render (JSX) ---
  return (
    <section
      ref={stageRef}
      className="auth-split-stage bg-particle-surface"
      onPointerMove={(event) => {
        particleHandlers.onPointerMove(event);
        handleStageMouseMove(event);
      }}
      onPointerLeave={() => {
        particleHandlers.onPointerLeave();
        handleStageMouseLeave();
      }}
    >
      <div className="auth-split-card" style={cardTrackStyle}>
        {/* Left side: interactive robot mascot */}
        <SplitStudioBotPanel
          mood={mascotMood}
          subtitle="Smart robotics marketplace access"
        />

        <div className="auth-split-form-pane">
          <header className="auth-form-header">
            <h1>Welcome Back</h1>
            <p>Sign in to continue to Mobifys</p>
          </header>

          <form
            onSubmit={handleSubmit(onSubmit, toastFirstFormError)}
            className="login-card-form"
            noValidate
          >
            {/* Email input group */}
            <div className="login-field-group">
              <label htmlFor="login-email" className="login-field-label">
                EMAIL
              </label>
              <div
                className={`login-input-pill ${focusedField === 'email' ? 'is-focused' : ''} ${
                  errors.email ? 'has-error' : ''
                }`}
              >
                <Mail className="login-input-icon" size={17} strokeWidth={1.8} />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your email"
                  aria-invalid={Boolean(errors.email)}
                  {...emailRegister}
                  onFocus={() => setFocusedField('email')}
                  onBlur={(event) => {
                    setFocusedField((prev) => (prev === 'email' ? null : prev));
                    emailRegister.onBlur(event);
                  }}
                />
              </div>
              {errors.email && <p className="login-field-error">{errors.email.message}</p>}
            </div>

            <div className="login-field-group">
              <label htmlFor="login-password" className="login-field-label">
                PASSWORD
              </label>
              <div
                className={`login-input-pill ${focusedField === 'password' ? 'is-focused' : ''} ${
                  errors.password ? 'has-error' : ''
                }`}
              >
                <Lock className="login-input-icon" size={17} strokeWidth={1.8} />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  aria-invalid={Boolean(errors.password)}
                  {...passwordRegister}
                  onFocus={() => setFocusedField('password')}
                  onBlur={(event) => {
                    setFocusedField((prev) => (prev === 'password' ? null : prev));
                    passwordRegister.onBlur(event);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="login-eye-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <Eye size={17} strokeWidth={1.8} />
                  ) : (
                    <EyeOff size={17} strokeWidth={1.8} />
                  )}
                </button>
              </div>
              {errors.password && <p className="login-field-error">{errors.password.message}</p>}
            </div>

            <div className="login-options-row">
              <label className="login-remember-control">
                <input
                  type="checkbox"
                  className="login-remember-input"
                  {...register('rememberMe')}
                />
                <span
                  className={`login-remember-box ${watchedRemember ? 'is-checked' : ''}`}
                  aria-hidden="true"
                >
                  {watchedRemember && <Check size={11} strokeWidth={3} />}
                </span>
                <span>Remember me</span>
              </label>

              <Link to="/forgot-password" className="login-accent-link">
                Forgot password?
              </Link>
            </div>

            {/* Primary Sign In submit button */}
            <button type="submit" disabled={isSubmitting} className="login-submit-pill">
              {isSubmitting ? (
                <TimelessLoader inline size="xs" tone="light" label="Signing in..." />
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <div className="login-sso-divider">
            <span>or</span>
          </div>

          {/* Google OAuth sign-in button */}
          <button type="button" onClick={handleGoogleSSO} className="login-google-pill">
            <svg className="login-google-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.37-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continue with Google
          </button>

          {/* Footer link to account registration */}
          <footer className="login-switch-footer">
            New to mobifys?{' '}
            <Link to="/signup" className="login-accent-link">
              Create an account
            </Link>
          </footer>
        </div>
      </div>
    </section>
  );
}
