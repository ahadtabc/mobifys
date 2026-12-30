// Auth Middleware: verify JWT tokens and role permissions

import User from '../models/User.js';
import HTTP_STATUS from '../constants/httpStatus.js';
import { AUTH_MESSAGES } from '../constants/messages.js';
import { stripSensitiveUserFields } from '../utils/serializers.js';
import {
  clearAuthCookies,
  getScopeConfig,
  isTokenIssuedBeforePasswordChange,
  revokeAllUserTokens,
  verifyAccessToken,
} from '../services/auth/tokenService.js';

// --- Token Extraction ---
// HttpOnly cookies only: Authorization/Bearer tokens are intentionally not
// accepted, so access tokens never traverse proxies/logs as headers.
const extractAccessToken = (req, cookieName) => req.cookies?.[cookieName] || null;

// --- Route Protection ---
const createProtectMiddleware = (scope) => async (req, res, next) => {
  try {
    const cfg = getScopeConfig(scope);
    const token = extractAccessToken(req, cfg.accessCookieName);

    if (!token) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: AUTH_MESSAGES.NOT_AUTHORIZED,
      });
    }

    const decoded = verifyAccessToken(token, scope);
    const user = await User.findById(decoded.userId).lean();

    if (!user || !cfg.allowedRoles.includes(user.role)) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: AUTH_MESSAGES.USER_ACCOUNT_NOT_FOUND,
      });
    }

    if (user.isDeleted) {
      await revokeAllUserTokens(user._id, scope);
      clearAuthCookies(res, scope);
      return res.status(HTTP_STATUS.FORBIDDEN).json({
        success: false,
        code: 'ACCOUNT_DELETED',
        message: 'This account has been deleted. Contact support within 30 days to restore it.',
      });
    }

    if (user.isBlocked || user.status === 'blocked') {
      await revokeAllUserTokens(user._id, scope);
      clearAuthCookies(res, scope);
      return res.status(HTTP_STATUS.FORBIDDEN).json({
        success: false,
        code: 'ACCOUNT_BLOCKED',
        message: AUTH_MESSAGES.ACCOUNT_BLOCKED,
      });
    }

    if (isTokenIssuedBeforePasswordChange(user, decoded.iat)) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json({
        success: false,
        message: AUTH_MESSAGES.PASSWORD_RECENTLY_CHANGED,
      });
    }

    req.user = stripSensitiveUserFields(user);
    next();
  } catch {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json({
      success: false,
      message: AUTH_MESSAGES.SESSION_EXPIRED,
    });
  }
};

// --- Auth Guards ---
export const protectUser = createProtectMiddleware('user');
export const protectAdmin = createProtectMiddleware('admin');
export const protect = protectUser;

// --- Admin Guard ---
export const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  return res.status(HTTP_STATUS.FORBIDDEN).json({
    success: false,
    message: AUTH_MESSAGES.ADMIN_ACCESS_REQUIRED,
  });
};
