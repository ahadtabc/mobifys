// Security Middleware: response hardening headers and API rate limits

import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { AUTH_MESSAGES } from '../constants/messages.js';

// --- Headers ---
// API responses are JSON, so a strict CSP is safe here. Uploaded images are
// served cross-origin to the storefront, so CORP must allow embedding.
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
    },
  },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  referrerPolicy: { policy: 'no-referrer' },
});

// --- Rate Limiting ---
const rateLimitMessage = { success: false, message: AUTH_MESSAGES.TOO_MANY_REQUESTS };

// Skipped under NODE_ENV=test so automated suites are not throttled.
const skipInTest = () => env.nodeEnv === 'test';

const baseOptions = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: skipInTest,
  message: rateLimitMessage,
};

// Broad ceiling for all API traffic (per IP).
export const globalLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  max: 600,
});

// Credential endpoints: login, signup, password reset.
export const authLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  max: 10,
});

// OTP send/verify endpoints (per-OTP attempt caps also live in otpService).
export const otpLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  max: 10,
});

// Checkout-sensitive writes: order placement.
export const checkoutLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  max: 30,
});
