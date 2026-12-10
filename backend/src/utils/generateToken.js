// generateToken: re-export auth token and env helpers

export {
  default,
  clearAuthCookies,
  getScopeConfig,
  getScopeForRole,
  hashToken,
  isTokenIssuedBeforePasswordChange,
  issueAuthTokens,
  parseDurationToMs,
  revokeAllUserTokens,
  revokeSessionToken,
  rotateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../services/auth/tokenService.js';

export { assertAuthEnv } from '../config/env.js';
