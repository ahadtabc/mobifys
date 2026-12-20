// Auth Routes: customer authentication, token refresh, and Google SSO

import express from 'express';
import passport from 'passport';
import {
  signupUser,
  verifySignupOtp,
  resendUserOtp,
  loginUser,
  forgotUserPassword,
  verifyForgotPasswordOtp,
  resetUserPassword,
  getUserMe,
  refreshUserToken,
  logoutUser,
  googleAuthCallback,
} from '../../../controllers/user/auth/authController.js';
import { protectUser } from '../../../middlewares/authMiddleware.js';
import { resolveClientBaseUrl, resolveGoogleCallbackUrl } from '../../../config/env.js';
import { authLimiter, otpLimiter } from '../../../middlewares/securityMiddleware.js';

const router = express.Router();

// --- Email & Password Auth ---
router.post('/signup', authLimiter, signupUser);
router.post('/verify-signup-otp', otpLimiter, verifySignupOtp);
router.post('/resend-otp', otpLimiter, resendUserOtp);
router.post('/login', authLimiter, loginUser);
router.post('/refresh', refreshUserToken);
router.post('/forgot-password', authLimiter, forgotUserPassword);
router.post('/verify-otp', otpLimiter, verifyForgotPasswordOtp);
router.post('/reset-password', authLimiter, resetUserPassword);
router.get('/me', protectUser, getUserMe);
router.post('/logout', logoutUser);

// --- Google OAuth ---
router.get('/google', (req, res, next) => {
  const callbackURL = resolveGoogleCallbackUrl(req);
  return passport.authenticate('google', {
    scope: ['profile', 'email'],
    session: false,
    callbackURL,
  })(req, res, next);
});

router.get('/google/callback', (req, res, next) => {
  const clientBaseUrl = resolveClientBaseUrl(req);
  const callbackURL = resolveGoogleCallbackUrl(req);
  passport.authenticate('google', { session: false, callbackURL }, (err, user) => {
    if (err || !user) {
      return res.redirect(`${clientBaseUrl}/login?error=sso_failed`);
    }
    req.user = user;
    return next();
  })(req, res, next);
}, googleAuthCallback);

export default router;
