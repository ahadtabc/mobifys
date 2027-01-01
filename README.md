# Mobifys.store

> A full-stack robotics and smart hardware e-commerce platform built with a **React 19 (Vite)** frontend and an **Express 5 + MongoDB** backend following a modular **MVC + Service Layer** architecture.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Quick Start](#quick-start)
  - [Prerequisites](#prerequisites)
  - [1. Backend Setup](#1-backend-setup)
  - [2. Frontend Setup](#2-frontend-setup)
- [Environment Variables](#environment-variables)
  - [Backend (`backend/.env`)](#backend-backendenv)
  - [Frontend (`frontend/.env.local`)](#frontend-frontendenvlocal)
- [Repository Layout](#repository-layout)
- [Features Overview](#features-overview)
  - [User Storefront & Account](#user-storefront--account)
  - [Catalog, Offers & Checkout](#catalog-offers--checkout)
  - [Admin Console & Analytics](#admin-console--analytics)
- [Security & Session Architecture](#security--session-architecture)
- [API Reference](#api-reference)
- [Available Scripts](#available-scripts)
- [Branching Model & CI](#branching-model--ci)

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, React Router 7, Redux Toolkit, React Hook Form, Axios, Lucide React, React Hot Toast, Three.js (lazy-loaded hero scenes), CSS Houdini PaintWorklet (`bg-particles`), Modular CSS |
| **Backend** | Node.js (>= 22, ES Modules), Express 5, MongoDB (Mongoose 9), Multer, Razorpay, PDFKit, ExcelJS, `india-pincode` |
| **Authentication** | Scoped JWT (access + rotating refresh `HttpOnly` cookies), 6-digit Email OTP, Passport Google OAuth 2.0, `bcryptjs` |
| **Storage & Mail** | Cloudflare R2 (with automatic local `/uploads` fallback), Nodemailer |

---

## Quick Start

### Prerequisites

- **Node.js** `>= 22.0.0` and `npm`
- **MongoDB** (local instance or MongoDB Atlas URI)
- *(Optional)* Gmail App Password / SMTP credentials for OTP emails, Google OAuth 2.0 credentials, Cloudflare R2 bucket, and Razorpay test/live keys

### 1. Backend Setup

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Generate strong 64-byte hex secrets for JWTs and cookies:

```powershell
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Fill in `backend/.env` (see [Environment Variables](#environment-variables)), then seed the default super admin account (`admin@mobifys.in`) and start the API server:

```powershell
npm run seed
npm run dev
```

The backend API will run at **`http://localhost:3001`** (`GET /api/health` to verify DB connectivity).

### 2. Frontend Setup

In a new terminal:

```powershell
cd frontend
npm install
npm run dev
```

The storefront and admin console will run at **`http://localhost:5173`** (with `/api` and `/uploads` proxied to `http://localhost:3001` via Vite).

- **Storefront**: `http://localhost:5173/`
- **Admin Console**: `http://localhost:5173/admin/login`

---

## Environment Variables

### Backend (`backend/.env`)

Reference template: [backend/.env.example](./backend/.env.example)

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | API port (default: `3001`) |
| `NODE_ENV` | No | `development` or `production` |
| `MONGO_URI` | **Yes** | MongoDB connection string (e.g. `mongodb://127.0.0.1:27017/mobifys`) |
| `JWT_USER_ACCESS_SECRET` | **Yes** | Secret for signing customer access JWTs |
| `JWT_USER_REFRESH_SECRET` | **Yes** | Secret for signing customer refresh JWTs |
| `JWT_ADMIN_ACCESS_SECRET` | **Yes** | Separate secret for signing admin access JWTs |
| `JWT_ADMIN_REFRESH_SECRET` | **Yes** | Separate secret for signing admin refresh JWTs |
| `JWT_ACCESS_EXPIRES_IN` | No | Access token TTL (default: `15m`) |
| `JWT_REFRESH_EXPIRES_IN` | No | Refresh token TTL (default: `7d`) |
| `JWT_REMEMBER_REFRESH_EXPIRES_IN` | No | Extended refresh TTL for "Remember Me" (default: `30d`) |
| `COOKIE_SECRET` | **Yes** | Secret for signed cookies |
| `EMAIL_USER` / `EMAIL_PASS` | For OTP | Email account / app password for OTP & password reset emails |
| `EMAIL_FROM_NAME`, `EMAIL_FROM`, `EMAIL_REPLY_TO` | No | Custom sender metadata |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | No | Optional custom SMTP relay settings |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | For SSO | Google OAuth 2.0 credentials (`http://localhost:3001/api/user/auth/google/callback`) |
| `R2_ENDPOINT`, `R2_REGION`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` | No | Cloudflare R2 object storage; falls back to local `/uploads` if unset |
| `CLIENT_URL` | Prod | Explicit frontend origin for redirects (optional in dev) |
| `CORS_ALLOWED_HOSTS` | No | Comma-separated allowed hostnames / domain suffixes |

### Frontend (`frontend/.env.local`)

Reference template: [frontend/.env.example](./frontend/.env.example)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | No | API base URL; leave unset in dev to use Vite proxy (`/api` -> `localhost:3001`) |
| `VITE_R2_PUBLIC_URL` | No | Public base URL for Cloudflare R2 asset fallbacks |
| `VITE_PROXY_TARGET` | No | Dev-server proxy target for `/api` and `/uploads` (default: `http://localhost:3001`) |

---

## Repository Layout

```text
mobifys/
├── frontend/                         # React client (Vite)
│   ├── public/
│   │   ├── mobifys-logo.svg          # Brand icon
│   │   └── worklets/
│   │       └── bg-particles.js       # CSS Houdini PaintWorklet interactive dot grid
│   └── src/
│       ├── api/                      # Axios instance & single-flight token refresh interceptor
│       ├── assets/                   # Static assets
│       ├── components/               # Shared, admin, and user UI/layout/modal components
│       ├── pages/
│       │   ├── admin/                # Admin auth, dashboard, recent orders & Top 10, reports, catalog, offers, orders, users
│       │   ├── shared/               # 404 Not Found & 500 Internal Server Error Mobifys Pod pages
│       │   └── user/                 # Storefront, auth/OTP, profile, addresses, wallet, referrals, cart, checkout, orders
│       ├── redux/                    # Redux store and auth slice
│       ├── styles/                   # Centralized CSS stylesheets (index.css, components/, pages/, shared/)
│       └── utils/                    # Hooks, API cache, live SSE sync, Razorpay, strict form validation, formatters
├── backend/                          # Express API (MVC + Service Layer)
│   ├── server.js                     # Entry point & 12-hour unpaid order cleanup scheduler
│   ├── seedAdmin.js                  # Default super-admin seeder
│   ├── .env.example                  # Environment variable template
│   ├── README.md                     # Backend architecture notes
│   └── src/
│       ├── app.js                    # Express app & middleware wiring
│       ├── config/                   # Mongoose DB, env, Passport, and Cloudflare R2 setup
│       ├── controllers/              # admin/ and user/ HTTP handlers
│       ├── middlewares/              # Auth guards, error handler, Multer upload
│       ├── models/                   # Mongoose schemas (User, Product, Variant, Order, Wallet, Offer, Coupon, DealOfTheDay, etc.)
│       ├── routes/                   # /api route definitions (admin/ & user/)
│       ├── services/                 # Business logic layer
│       ├── templates/                # HTML email templates
│       ├── utils/                    # ApiError, asyncHandler, memoryCache, catalogEvents, serializers
│       └── validators/               # Request validation helpers
└── .gitignore
```

---

## Features Overview

### User Storefront & Account
- **Authentication & Interactive UI**:
  - Email/password signup, login, and address forms with strict frontend + backend validation (email format, Indian phone/PIN, repeated-char & digit-only guards).
  - Login with **Remember Me** support, **Google OAuth 2.0** single sign-on, and OTP-based forgot/reset password.
  - Interactive CSS Houdini PaintWorklet (`bg-particles`) dot-grid hover effect on auth stages paired with a pointer-tracking studio mascot.
- **Profile, Wallet & Referrals**:
  - View and edit profile details, upload/crop avatar (Cloudflare R2 or local `/uploads` fallback), change password, and perform a 2-step OTP email update.
  - **My Wallet**: Razorpay wallet recharge, balance tracking, and transaction history with full timestamps.
  - **Refer & Earn**: Referral code copy, native Web Share API link sharing, and standardized referred-user status badges.
  - **Unblock Verification**: Accounts unblocked by an admin require **first-login OTP verification** (`requiresUnblockOtp`) before resuming normal access.
- **Address Book**: Create, edit, and delete Indian delivery addresses with `india-pincode` validation and confirmation dialogs.

### Catalog, Offers & Checkout
- **Storefront Catalog & Reviews**: Browse by category or brand, search/filter/sort/paginate products, view multi-variant product details (color/tier), interactive image zoom, and verified customer reviews (up to **4 review images** per review). Real-time catalog updates stream via SSE (`/api/products/events`).
- **Cart, Wishlist, Coupons & Offers**: Stock-aware cart management, wishlist toggling, product/category-scoped coupons (with min-order, discount caps, and automatic expiry/usage-limit inactivation), category/product offers (auto-inactivated when expired or usage limit reached), and **Deal of the Day** promotions.
- **Checkout, Payment Recovery & Orders**:
  - Address-based **Cash on Delivery (COD)**, **Razorpay** online checkout (guarded at Razorpay's ₹5,00,000 per-order limit), and **Mobifys Wallet** payments.
  - **Payment-Confirmed Stock Deduction**: Exact variant/color stock is deducted only when payment succeeds (`stockDeducted` tracking), and unpaid Razorpay orders are **automatically cancelled after 12 hours**.
  - **Order Confirmation & History**: Inverse emerald **Order Success** page with Ordered Products & 4-step fulfillment tracker, **Payment Failed** recovery (retry Razorpay or switch to COD/Wallet), Split Header & Footer **My Orders** cards, compact Return Window indicator, 7-day returns, and downloadable **PDF invoices**.
- **Responsive UI & Brand Polish**: Fully responsive across mobile, tablet, and desktop viewports; Mobifys-styled confirmation modals, `TimelessLoader`, and matching animated Mobifys Squircle Pod **404** (`/404` / `*`) and **500** (`/500` + error boundaries) pages.

### Admin Console & Analytics
- **Admin Auth**: Dedicated admin login (with `bg-particles` background), OTP password reset, and a gradient crimson pill Log Out button in the navbar.
- **Analytics Dashboard & Reports**:
  - Animated revenue/order charts and category share breakdown.
  - Full-width **Recent Orders** table and a 3-column operational grid (**Order Pipeline**, **Low Stock Alerts**, and **Quick Actions**) below the charts.
  - Colored **Top 10 Leaderboards** for Best Selling Products, Categories, and Brands with relative revenue bars.
  - Downloadable sales reports in **PDF** and **Excel** formats.
- **User Management**: Searchable, filterable users table with status counts (`Total Users`, `Active Users`, `Blocked Users`) and **User Details** page with block/unblock actions.
- **Catalog, Inventory & Marketing**: Manage categories, brands (with logos), products with variants/gallery/pricing, inventory stock levels, review moderation, coupons, offers (with search, type filter, `Active` / `Inactive` status filter, and active toggle), and Deal of the Day.
- **Orders & Returns**: Full order fulfillment lifecycle (`Single Product` / `Multiple Products` filter & pills) with per-item status updates and cancel/return review queues.

---

## Security & Session Architecture

- **Session Isolation**: Separate user and admin JWT secret pairs (`mobifys_user_*` and `mobifys_admin_*`) stored in `HttpOnly` cookies so customer and admin sessions never collide.
- **Token Rotation**: MongoDB-backed rotating refresh tokens with automatic invalidation on password change.
- **Single-Flight Refresh**: Frontend Axios interceptor queues concurrent requests during token refresh to avoid race conditions.
- **Rate Limiting**: Dedicated limiters on credential endpoints (login/signup/reset), OTP send/verify (with a 30-second resend cooldown per email + purpose), checkout, and a global API ceiling.
- **Security Headers & Upload Safety**:
  - Helmet security headers (`default-src 'none'` CSP for API responses, frame/referrer policies, `X-Content-Type-Options`).
  - Image uploads accept raster formats only (`JPG`, `PNG`, `WebP`, `GIF`; SVG excluded) and verify file signatures via magic-byte sniffing.
- **Transactional Integrity**: Order placement, payment verification stock deduction, coupon usage, and cart clearing run inside MongoDB transactions on replica sets/Atlas with automatic compensation fallback on standalone MongoDB; `db.js` manages clean Mongoose startup connection (`connectDB`) and graceful shutdown (`disconnectDB`).
- **Safe Error Handling**: Unexpected server errors return a generic message to clients while logging full diagnostics server-side.

---

## API Reference

All routes are mounted under `/api` (see [backend/src/routes/index.js](./backend/src/routes/index.js)).

### Public & Customer Routes (`/api/user/*`)

| Base Path | Description |
| --- | --- |
| `/api/health` | API and MongoDB connection health check |
| `/api/user/auth` | Signup, OTP verification, login, Google OAuth, password reset, refresh, logout |
| `/api/user/profile` | Profile retrieval/update, avatar upload, password change, 2-step email OTP change |
| `/api/user/addresses` | Delivery address CRUD & pincode lookup |
| `/api/user/wallet` | Wallet balance, transaction history, and referral rewards |
| `/api/user/categories`, `/api/user/products` | Storefront catalog & reviews (also mounted at `/api/products`) |
| `/api/user/cart`, `/api/user/wishlist`, `/api/user/coupons` | Cart, wishlist, and coupon validation |
| `/api/user/orders` | Checkout (COD & Razorpay), order history/details, cancel/return, PDF invoices |
| `/api/user/deals` | Active Deal of the Day promotions |

### Admin Routes (`/api/admin/*`)

| Base Path | Description |
| --- | --- |
| `/api/admin/auth` | Admin login, OTP reset, refresh, logout |
| `/api/admin/profile` | Admin profile & password management |
| `/api/admin/dashboard` | Dashboard KPIs, charts & Top 10 leaderboards |
| `/api/admin/reports` | Sales reports & PDF/Excel exports |
| `/api/admin/users` | User listing, details, block/unblock |
| `/api/admin/categories`, `/api/admin/brands`, `/api/admin/products` | Catalog CRUD & variant management |
| `/api/admin/inventory`, `/api/admin/reviews` | Stock updates & review moderation |
| `/api/admin/coupons`, `/api/admin/offers`, `/api/admin/deals` | Coupons, offers & Deal of the Day management |
| `/api/admin/orders`, `/api/admin/returns` | Order fulfillment & return review queues |

---

## Available Scripts

### Backend (`cd backend`)

| Command | Action |
| --- | --- |
| `npm run dev` | Start API with `node --watch server.js` |
| `npm run start` | Start API in production mode |
| `npm run seed` | Seed default super admin (`admin@mobifys.in`) |
| `npm run lint` | Run ESLint across backend source |

### Frontend (`cd frontend`)

| Command | Action |
| --- | --- |
| `npm run dev` | Start Vite dev server (`http://localhost:5173`) |
| `npm run build` | Build production bundle to `frontend/dist` |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Run ESLint across frontend source |

---

## Branching Model & CI

| Branch | Purpose |
| --- | --- |
| `main` | Stable, production-ready code. Merged only from `develop`. |
| `develop` | Integration branch where all completed features land first. |
| `feature/*` | Task-scoped branches created from `develop`. |

- **Current Module**: **Module 19 — Payments, Wallet, Offers & Analytics**
- **Quality Checks**: Run `npm run lint` in both `backend/` and `frontend/`, plus `npm run build` in `frontend/`.
- **Sub-Package Docs**: See [backend/README.md](./backend/README.md) for backend architecture details and [frontend/README.md](./frontend/README.md) for frontend setup notes.
