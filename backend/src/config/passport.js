// Passport Config: register Google OAuth 2.0 login strategy

import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import User from '../models/User.js';
import { env } from './env.js';
import { AUTH_MESSAGES } from '../constants/messages.js';

// --- Google Strategy ---
const configurePassport = () => {
  if (!env.google.clientId || !env.google.clientSecret) {
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: env.google.clientId,
        clientSecret: env.google.clientSecret,
        callbackURL: env.google.callbackUrl,
        proxy: true,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value?.toLowerCase();
          if (!email) {
            return done(new Error('Google account has no public email'), null);
          }

          let user = await User.findOne({ email });

          // --- Existing User ---
          if (user) {
            if (user.role !== 'user') {
              return done(null, false, { message: AUTH_MESSAGES.GOOGLE_USE_ADMIN_PORTAL });
            }
            if (user.isDeleted) {
              return done(null, false, {
                message: 'This account has been deleted and is in the 30-day recovery bin. Contact support to restore it.',
              });
            }
            if (user.isBlocked || user.status === 'blocked') {
              return done(null, false, { message: AUTH_MESSAGES.GOOGLE_ACCOUNT_BLOCKED });
            }
            if (!user.googleId) {
              user.googleId = profile.id;
              user.emailVerified = true;
              if (!user.profileImage && profile.photos?.[0]?.value) {
                user.profileImage = profile.photos[0].value;
              }
              await user.save();
            }
            return done(null, user);
          }

          // --- New User ---
          user = await User.create({
            name: profile.displayName || 'Mobifys User',
            email,
            googleId: profile.id,
            profileImage: profile.photos?.[0]?.value || '',
            role: 'user',
            status: 'active',
            emailVerified: true,
            isBlocked: false,
          });

          return done(null, user);
        } catch (error) {
          return done(error, null);
        }
      }
    )
  );
};

export default configurePassport;
