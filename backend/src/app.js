import express from 'express';
import path from 'path';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import passport from 'passport';
import { env } from './config/env.js';
import configurePassport from './config/passport.js';
import apiRoutes from './routes/index.js';
import { notFound, errorHandler } from './middlewares/errorMiddleware.js';

configurePassport();

const app = express();

const isAllowedOriginHost = (origin) => {
  if (!env.corsAllowedHosts.length) return false;
  try {
    const { hostname } = new URL(origin);
    return env.corsAllowedHosts.some((rule) =>
      rule.startsWith('.')
        ? hostname.endsWith(rule) || hostname === rule.slice(1)
        : hostname === rule
    );
  } catch {
    return false;
  }
};

// Core middleware
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        env.clientUrls.includes(origin) ||
        (!env.isProd && isAllowedOriginHost(origin))
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser(env.cookieSecret));
app.use(passport.initialize());

// Static files & API routes
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
app.use('/api', apiRoutes);

// Error handlers
app.use(notFound);
app.use(errorHandler);

export default app;
