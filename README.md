# Mobifys.store

A full-stack e-commerce web application built with a React (Vite) frontend and an Express + MongoDB backend following an MVC + service-layer architecture.

## Tech Stack

| Layer        | Stack                                                                 |
| ------------ | --------------------------------------------------------------------- |
| Frontend     | React (Vite), React Router, Redux Toolkit, Axios, Lucide React, React Hot Toast, Three.js (hero scenes, lazy-loaded), modular CSS |
| Backend      | Node.js (ES Modules), Express 5, MongoDB (Mongoose), Multer           |
| Auth         | Scoped JWT (access + rotating refresh HttpOnly cookies), OTP email, Passport Google OAuth 2.0, `bcryptjs` |
| Storage/Mail | Cloudflare R2 with local `/uploads` fallback, Nodemailer |

## Repository Layout

```text
mobifys/
├── frontend/                     # React client (Vite)
│   └── src/
│       ├── api/                  # Axios instance & token refresh interceptor
│       ├── assets/               # Static assets
│       ├── components/           # Shared, admin, and user layout/modal components
│       ├── pages/
│       │   ├── admin/            # Admin auth, dashboard, UsersList, UserDetails
│       │   └── user/             # Storefront, auth/OTP, profile, addresses
│       ├── redux/                # Store and auth slice
│       └── utils/                # Client helpers
├── backend/                      # Express API (MVC + service layer)
│   ├── server.js                 # Entry point
│   ├── seedAdmin.js              # Default admin seeder
│   ├── .env.example              # Environment variable template
│   ├── README.md                 # Backend architecture notes
│   └── src/
│       ├── app.js                # Express app & middleware wiring
│       ├── config/               # DB, env, Passport, and Cloudflare R2 configuration
│       ├── controllers/          # admin/ and user/ HTTP handlers
│       ├── middlewares/          # Auth guards, error handler, Multer upload
│       ├── models/               # Address, Brand, Cart, Category, Coupon, DealOfTheDay, Order, Otp, Product, RefreshToken, User, Variant schemas
│       ├── routes/               # /api route definitions (admin/ & user/)
│       ├── services/             # Business logic layer
│       ├── templates/            # HTML email templates
│       ├── utils/                # ApiError, asyncHandler, tokens, serializers
│       └── validators/           # Request validation helpers
├── .github/workflows/ci.yml      # CI: backend lint/syntax + frontend lint/build, npm audit (prod deps)
└── .gitignore
```

## Implemented Features (Modules 16–18)

### User Storefront & Account
- **Authentication**: Email/password signup with validation and 6-digit email OTP verification, login with Remember Me support, Google OAuth 2.0 SSO, and OTP-based forgot/reset password.
- **Profile Management**: View and edit account details, upload profile avatar (Cloudflare R2 or local `/uploads` fallback), change password with visibility toggles, and perform a 2-step OTP email update.
- **Address Management**: Create, update, and delete Indian delivery addresses with confirmation dialogs and field validation.

### Catalog & Shopping (Modules 17–18)
- **Storefront Catalog**: Category/brand browsing, product listing with filters/search/sort/pagination, product details with variants (color/tier), image gallery + zoom, reviews.
- **Cart, Wishlist & Coupons**: Quantity/stock-aware cart, wishlist toggle, coupon validation scoped to products/categories with min-order and discount caps.
- **Deals**: Deal of the Day promotions managed in admin and surfaced on the storefront.
- **Checkout & Orders**: Address-based COD checkout, order placement with atomic stock deduction and coupon-usage counting, order history/details, item/full cancel and return flows (7-day window), PDF invoice download.

### Admin Console
- **Admin Auth**: Dedicated admin login and OTP password reset flow isolated from storefront user cookies.
- **User Management**: Searchable and filterable users table (`UsersList`) with status counts, account detail inspection (`UserDetails`), and block/unblock toggle with confirmation modal.
- **Catalog Management**: Categories, brands (with logos), products with variants/gallery/pricing, stock inventory view and updates, and review moderation.
- **Orders & Marketing**: Order list/details with per-item fulfillment status, cancel/return review queues, coupons, and Deal of the Day.

### Security & Session Architecture
- Separate user and admin JWT access/refresh secret pairs (`mobifys_user_*` and `mobifys_admin_*`) delivered via `HttpOnly` cookies.
- Mongo-backed rotating refresh tokens with password-change invalidation.
- Frontend Axios interceptor handles single-flight token refresh on expired access tokens.
- Rate limiting on credential endpoints (login/signup/reset), OTP send/verify, a global API ceiling, and a checkout limiter; 30-second OTP resend cooldown per email+purpose.
- Helmet-style security headers (CSP `default-src 'none'` for the API, `X-Content-Type-Options`, frame/referrer policies).
- Image uploads accept raster formats only (JPG/PNG/WebP/GIF — SVG excluded because it can carry scripts) and are verified by magic-byte sniffing; the stored extension/content-type come from the verified type, never the client filename/mimetype.
- Order placement (order + stock + coupon usage + cart clear) runs in a MongoDB transaction when the deployment is a replica set/Atlas, with manual compensation fallback on standalone Mongo.
- Unknown server errors return a generic message; details are logged server-side only.

## API Route Groups

All routes are mounted under `/api` (see [backend/src/routes/index.js](./backend/src/routes/index.js)):

| Base Path             | Purpose                                      |
| --------------------- | -------------------------------------------- |
| `/api/health`         | API health check                             |
| `/api/user/auth`      | User signup, OTP verification, login, Google OAuth, password reset, refresh/logout |
| `/api/user/profile`   | User profile retrieval, update, avatar upload, email OTP change |
| `/api/user/addresses` | User delivery address CRUD                   |
| `/api/user/categories`, `/api/user/products` | Storefront catalog (also mounted at `/api/products`) |
| `/api/user/cart`, `/api/user/wishlist`, `/api/user/coupons` | Cart, wishlist, coupon validation |
| `/api/user/orders`    | Checkout, order history/details, cancel/return, PDF invoices |
| `/api/user/deals`     | Deal of the Day                              |
| `/api/admin/auth`     | Admin login, OTP reset, refresh, logout      |
| `/api/admin/profile`  | Admin profile/password                       |
| `/api/admin/users`    | Admin user listing, details, block/unblock   |
| `/api/admin/categories`, `/api/admin/brands`, `/api/admin/products`, `/api/admin/inventory`, `/api/admin/reviews` | Catalog & stock management |
| `/api/admin/coupons`, `/api/admin/deals` | Marketing management              |
| `/api/admin/orders`, `/api/admin/returns` | Order fulfillment & return reviews |

## Quick Start

### 1. Backend Setup

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Update `backend/.env` with your MongoDB URI, email/OAuth/Cloudflare R2 credentials (if used), and strong random hex secrets (for example via `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`).

Key environment variables defined in [backend/.env.example](./backend/.env.example):
- `PORT` (default `3001`), `NODE_ENV`, `MONGO_URI`, `CLIENT_URL` (default `http://localhost:5173`)
- `JWT_USER_ACCESS_SECRET`, `JWT_USER_REFRESH_SECRET`, `JWT_ADMIN_ACCESS_SECRET`, `JWT_ADMIN_REFRESH_SECRET`
- `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `JWT_REMEMBER_REFRESH_EXPIRES_IN`, `COOKIE_SECRET`
- `EMAIL_USER`, `EMAIL_PASS`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`
- `R2_ENDPOINT`, `R2_REGION`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`

Seed the default super admin account (`admin@mobifys.in`) and start the backend server:

```powershell
npm run seed
npm run dev
```

Backend runs on `http://localhost:3001`. Available scripts in `backend/package.json`: `npm run start`, `npm run dev`, `npm run seed`, `npm run lint`. Both packages require Node >= 22.

### 2. Frontend Setup

```powershell
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:5173`. Optional env overrides are documented in `frontend/.env.example` (`VITE_API_URL`, `VITE_R2_PUBLIC_URL`, `VITE_PROXY_TARGET`). Available scripts in `frontend/package.json`: `npm run dev`, `npm run build`, `npm run lint`, `npm run preview`.

## Branching Model

| Branch      | Purpose                                           |
| ----------- | ------------------------------------------------- |
| `main`      | Stable, working code. Only merged from `develop`. |
| `develop`   | Integration branch. All features land here first. |
| `feature/*` | One branch per task, created from `develop`.      |

Current module: **Module 18 — Orders & Inventory**.

See [backend/README.md](./backend/README.md) for backend layer details and [frontend/README.md](./frontend/README.md) for frontend setup. CI (`.github/workflows/ci.yml`) runs backend lint + syntax check and frontend lint + build on pushes/PRs.
