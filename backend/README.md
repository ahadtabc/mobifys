# Mobifys Backend

Node.js (ES Modules) + Express 5 + MongoDB (Mongoose) REST API for the Mobifys store, following an MVC pattern with a service layer. Requires Node >= 22.

## Setup

```powershell
npm install
Copy-Item .env.example .env   # then fill in real values
npm run seed                  # creates admin@mobifys.in if missing
npm run dev                   # http://localhost:3001
```

Environment variables are documented in `.env.example`. The server refuses to start unless the four JWT secrets and `COOKIE_SECRET` are set, at least 32 characters long, and all distinct.

## Scripts

| Script | Description |
| --- | --- |
| `npm run start` | Start the API |
| `npm run dev` | Start with Node's built-in watcher (`node --watch`) |
| `npm run seed` | Create the default admin (see warning below) |
| `npm run lint` | ESLint (flat config) |

## Architecture

```text
server.js               Entry point: validate env, connect DB, listen
seedAdmin.js            Default-admin seeder
src/
  app.js                Express app: security headers, CORS, rate limits, compression, routes, errors
  config/               db.js, env.js (config + origin resolution + secret validation), passport.js (Google OAuth), r2.js (signed S3 requests)
  constants/            httpStatus.js, messages.js (all user-facing strings)
  controllers/          Thin HTTP handlers grouped admin/ and user/ (auth, account, catalog, marketing, orders, shopping)
  middlewares/          authMiddleware (scoped JWT guards), securityMiddleware (helmet headers + limiters),
                        uploadMiddleware (Multer + magic-byte sniffing), responseMiddleware (Brotli/gzip + cache headers),
                        errorMiddleware (404 + global handler)
  models/               Address, Brand, Cart, Category, Coupon, DealOfTheDay, Order, Otp, Product, RefreshToken, User, Variant
  routes/               /api mounting: index -> admin/* and user/* sub-routers
  services/             Business logic: account, auth, catalog, common (email/otp/r2), marketing, orders, shopping
  templates/            HTML email templates (OTP)
  utils/                ApiError, asyncHandler, serializers, query helpers, memoryCache, catalogEvents (SSE), transaction helper
  validators/           Hand-written request validators (ObjectId, auth, address, brand, category, product) — no validation library
```

Rule of thumb: models define shape, services own business logic (no `req`/`res`), controllers translate HTTP <-> services, routes wire middleware -> controller.

## Auth & session model

- Separate user/admin JWT secret pairs, audiences, cookie names, and refresh-cookie paths (`tokenService.js`).
- Access tokens: short-lived (default 15m), HS256 with issuer/audience/type/scope claim checks.
- Refresh tokens: rotating, stored hashed (SHA-256) in Mongo with token-family reuse detection — replaying an old refresh token revokes the whole family.
- Password changes invalidate earlier tokens (`passwordChangedAt`); blocked accounts are revoked on the next authenticated request.
- Google OAuth 2.0 via Passport (user scope only).

## Security controls

- Rate limiting (`securityMiddleware.js`): global API ceiling, stricter limits on login/signup/password-reset, OTP send/verify, and checkout; plus a 30s OTP resend cooldown per email+purpose in `otpService.js` (OTP itself: bcrypt-hashed, 2-minute TTL, max 5 attempts).
- Helmet headers with a strict API CSP (`default-src 'none'`); CORS allowlist from `CLIENT_URL`/`CORS_ALLOWED_HOSTS` (tunnel suffixes ignored in production).
- Uploads: raster images only (JPG/PNG/WebP/GIF, SVG excluded — it can carry scripts), 5 MB in-memory limit, and mandatory magic-byte verification in `r2Service` — extension and content-type stored are derived from the verified signature.
- Email fails closed in production: if SMTP credentials are missing, OTP sending throws instead of logging codes (dev still prints OTPs to the console when email is unconfigured).
- Errors: operational errors (`ApiError`/validation/Multer) return their message; everything else is logged server-side and returned as a generic 500.

## Orders & transactions

Order placement (`orderService.placeUserOrder`) writes the order, deducts stock (atomic `$gte`-guarded increments), increments coupon `usageCount`, and clears the cart. When MongoDB is a replica set/Atlas these writes run in a transaction (`utils/transaction.js`); on standalone Mongo (local dev) it falls back to the previous manual compensation (delete order / roll back stock and coupon count on failure).

Public catalog reads use a small in-process TTL cache + SSE invalidation events (`memoryCache.js`, `catalogEvents.js`) — single-instance only; use a shared cache/Redis before scaling the API horizontally.

## ⚠️ Seeder warning

`seedAdmin.js` creates `admin@mobifys.in` with a hardcoded password (`Admin@123`) if the account does not exist. Change it immediately after seeding any real deployment — or better, edit the seeder to read the password from the environment before running it anywhere public.
