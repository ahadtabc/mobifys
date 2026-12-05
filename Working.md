# Mobifys — Complete Project Architecture & Working Guide

Welcome to the complete, step-by-step working guide for **Mobifys** (`mobifys.store`), a full-stack robotics & smart hardware e-commerce platform.

This document explains **how everything works from initial startup to every user and admin feature**, mapped directly to the actual files and folders in this repository.

---

## 1. Big Picture: How Mobifys Works

Mobifys is split into two main applications:
1. **`frontend/` (React + Vite)** — The website customers and admins interact with in the browser.
2. **`backend/` (Node.js + Express + MongoDB)** — The REST API server that handles business rules, security, emails, file uploads, and database storage.

```mermaid
flowchart LR
    Browser["Browser (React + Redux)"] -->|"/api/* via Vite proxy"| Express["Express Server (app.js)"]
    Express -->|"Auth & Upload Checks"| MW["Middlewares (JWT / Multer)"]
    MW --> Routes["Routes (/api/user, /api/admin, /api/products)"]
    Routes --> Controllers["Controllers (HTTP req/res)"]
    Controllers --> Services["Services (Business Logic)"]
    Services --> Models["Mongoose Models (MongoDB)"]
    Services --> S3["AWS S3 or Local /uploads"]
    Services --> Mail["Nodemailer (OTP Emails)"]
```

### Tech Stack Summary
| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router v7, Redux Toolkit, Axios, React Hook Form, Lucide React, React Hot Toast, Three.js (3D Hero Carousel), `react-easy-crop`, `react-inner-image-zoom`, Tailwind CSS v4 + modular CSS |
| **Backend** | Node.js (ES Modules), Express 5, MongoDB + Mongoose 9, Passport (`passport-google-oauth20`), `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `multer`, `@aws-sdk/client-s3`, Nodemailer |

---

## 2. Complete Project File Structure

### Root Directory (`mobifys/`)
```text
mobifys/
├── backend/                     # Express 5 + MongoDB API server
├── frontend/                    # React + Vite web application
├── Working.md                   # This complete workflow & architecture guide
├── README.md                    # Repository overview
├── CONTRIBUTING.md              # Git branching & workflow guide
└── MOBIFYS_GEMINI_PROMPT.md     # Project prompt / reference notes
```

### Backend Directory (`backend/`)
```text
backend/
├── server.js                    # Entry point: validates env, connects DB, starts HTTP server
├── seedAdmin.js                 # Seeds default admin account (admin@mobifys.in)
├── package.json                 # Scripts: start, dev, seed
├── .env / .env.example          # Environment configuration
└── src/
    ├── app.js                   # Express setup (CORS, JSON, cookies, Passport, /uploads, /api, errors)
    ├── config/
    │   ├── env.js               # Loads .env & asserts 32+ char distinct JWT/cookie secrets
    │   ├── db.js                # Connects Mongoose to MongoDB
    │   ├── passport.js          # Configures Google OAuth 2.0 strategy
    │   └── s3.js                # Configures AWS S3 client
    ├── middlewares/
    │   ├── authMiddleware.js    # protectUser, protectAdmin, adminOnly + blocked-user check
    │   ├── uploadMiddleware.js  # Multer in-memory image filter (5 MB limit)
    │   └── errorMiddleware.js   # 404 notFound & centralized errorHandler
    ├── models/                  # MongoDB Mongoose schemas (8 models)
    │   ├── User.js              # Users & Admins (roles, wallet, wishlist, referralCode, Google ID)
    │   ├── Address.js           # Saved Indian delivery addresses
    │   ├── Category.js          # Product categories (slug, image, listing visibility, soft delete)
    │   ├── Product.js           # Products with color image groups, tier descriptions, variants, reviews
    │   ├── Cart.js              # Per-user shopping cart items (product, qty, color, tier)
    │   ├── Coupon.js            # Promo codes (percentage/flat, min order, max cap, category/product scope)
    │   ├── Otp.js               # Hashed 6-digit OTPs with TTL auto-expiry
    │   └── RefreshToken.js      # Rotating refresh tokens with family tracking & TTL expiry
    ├── routes/                  # Route definitions mounted under /api
    │   ├── index.js             # /api/health, /api/admin, /api/user, /api/products alias
    │   ├── admin/               # Admin route modules (auth, profile, users, categories, products, coupons)
    │   └── user/                # User route modules (auth, profile, addresses, categories, products, cart, wishlist, coupons)
    ├── controllers/             # Thin HTTP handlers using asyncHandler (admin/, user/, shared/)
    ├── services/                # Core business logic (auth/, account/, catalog/, shopping/, common/)
    ├── templates/
    │   └── emailTemplates.js    # HTML templates for OTP & verification emails
    ├── validators/              # Input validation helpers (auth, address, category, product)
    └── utils/                   # ApiError, asyncHandler, generateToken, serializers
```

### Frontend Directory (`frontend/`)
```text
frontend/
├── index.html                   # HTML shell mounting <div id="root">
├── vite.config.js               # Vite config (@ alias -> src/, /api & /uploads proxy -> :3001)
├── package.json                 # Scripts: dev, build, lint, preview
└── src/
    ├── main.jsx                 # Entry point: mounts Redux Provider, Toaster, and <App />
    ├── App.jsx                  # BrowserRouter, AuthInitializer, SessionMonitor, Suspense routes
    ├── index.css                # Global CSS variables (--primary: #ff5722, etc.) & resets
    ├── api/
    │   └── axiosInstance.js     # Axios client (withCredentials) + token refresh & block-logout interceptor
    ├── redux/
    │   ├── store.js             # Configures Redux store (auth + cart slices)
    │   └── slices/
    │       ├── authSlice.js     # Stores user, admin, and initialized flag
    │       └── cartSlice.js     # Stores cart items, totals, discount, and checkout readiness
    ├── routes/
    │   ├── RouteGuards.jsx      # RouteFallback, ProtectedUserRoute, ProtectedAdminRoute, AdminLegalShell
    │   ├── userRoutes.js        # All storefront, auth, and user account routes
    │   └── adminRoutes.js       # All admin console routes & module placeholders
    ├── components/
    │   ├── common/              # MobifysSelect, OrbitLoader, OtpInput, PageLimitInput
    │   ├── admin/               # AdminLayout, BlockConfirmModal, ImageCropperModal
    │   └── user/                # UserLayout, UserAccountLayout, ProductCard, HeroCarousel + 4 Three.js heroScenes
    ├── pages/
    │   ├── admin/               # Admin auth, profile, users, categories, products, coupons
    │   ├── user/                # Home, catalog, product details, auth/OTP, account pages, cart, checkout, info
    │   └── shared/              # PrivacyPolicyPage, TermsPage (shared by user & admin layouts)
    ├── styles/                  # Shared admin & info CSS (adminList.css, adminForm.css, adminConfirmModal.css, infoPages.css)
    └── utils/                   # colorSwatches.js, copyTextToClipboard.js, formValidation.js
```

---

## 3. Initial Startup Flow (From Zero to Ready)

### A. Backend Boot Sequence
1. **`backend/server.js`** starts the application:
   - Imports `env` and calls `assertAuthEnv()` from `src/config/env.js`. This checks that all 5 required secrets (`JWT_USER_ACCESS_SECRET`, `JWT_USER_REFRESH_SECRET`, `JWT_ADMIN_ACCESS_SECRET`, `JWT_ADMIN_REFRESH_SECRET`, `COOKIE_SECRET`) exist, are at least 32 characters long, and are all unique. If not, the server refuses to start.
   - Calls `connectDB()` (`src/config/db.js`) to connect Mongoose to `MONGO_URI`.
   - Starts listening on `env.port` (default `3001`).
2. **`backend/src/app.js`** configures the Express pipeline:
   - Calls `configurePassport()` (`src/config/passport.js`) to register the Google OAuth 2.0 strategy when Google credentials are configured.
   - Enables `trust proxy`, disables `x-powered-by`, and sets up `cors` with `credentials: true` so cookies travel between frontend and backend.
   - Parses JSON/URL-encoded bodies (1 MB limit) and signed/unsigned cookies via `cookieParser`.
   - Serves local uploaded images statically at `/uploads`.
   - Mounts all API routes under `/api` (`src/routes/index.js`).
   - Attaches `notFound` (404) and `errorHandler` (`src/middlewares/errorMiddleware.js`) at the end.

### B. Frontend Boot Sequence
1. **`frontend/src/main.jsx`** runs in the browser:
   - Wraps `<App />` in Redux `<Provider store={store}>` (`src/redux/store.js`).
   - Renders `<Toaster />` from `react-hot-toast` at the bottom-right for notifications.
2. **`frontend/src/App.jsx`** initializes routing and session state:
   - Renders `<BrowserRouter>` -> `<AuthInitializer>` -> `<SessionMonitor>` -> `<Suspense fallback={<RouteFallback />}>` -> `<AppRoutes />`.
   - **`AuthInitializer`**: Checks `window.location.pathname.startsWith('/admin')`:
     - On `/admin*` paths, calls `GET /api/admin/auth/me` and dispatches `setAdmin(...)` if valid.
     - On storefront/user paths, calls `GET /api/user/auth/me` and dispatches `setUser(...)` if valid.
     - Always dispatches `setAuthInitialized()` in `finally` so route guards know session detection finished.
   - **`SessionMonitor`**:
     - Listens for window `focus` events (throttled to every 3 seconds) when a user is logged in, silently calling `GET /api/user/auth/me` to verify the account wasn't blocked in the background.
     - Listens for the custom `account-blocked-logout` window event and redirects immediately to `/admin/login` or `/login`.
3. **Vite Proxy (`frontend/vite.config.js`)**:
   - In development, any frontend request to `/api/*` or `/uploads/*` is automatically proxied to `http://localhost:3001` (or `VITE_PROXY_TARGET`), keeping cookies on the same origin.

---

## 4. How Every API Request Travels (MVC + Service Pattern)

Every backend feature follows a strict 4-layer separation:

1. **Routes (`backend/src/routes/...`)** — Maps HTTP method + URL path, attaches `protectUser` / `protectAdmin` / `adminOnly` / `upload` middlewares.
2. **Controllers (`backend/src/controllers/...`)** — Wrapped in `asyncHandler` (`src/utils/asyncHandler.js`). Extracts `req.params`, `req.query`, `req.body`, `req.user`, `req.file(s)`, calls a service, and sends JSON.
3. **Services (`backend/src/services/...`)** — Contains all business rules, validation calls (`src/validators/`), database queries, S3 uploads, and email sending. Throws `ApiError(statusCode, message)` on failure.
4. **Models (`backend/src/models/...`)** — Mongoose schemas, indexes, and hooks (e.g., `Product.js` auto-generates slugs, variant SKUs, and `discountPercentage`; `User.js` auto-generates `referralCode` for users).

If an error is thrown anywhere inside an `asyncHandler`, Express forwards it directly to `errorHandler` in `errorMiddleware.js`, which formats CastError, Mongoose ValidationError, duplicate key (`11000`), Multer size errors, and custom `ApiError` flags (`needsVerification`, `authProvider`, `code`) cleanly.

---

## 5. Authentication, Security & Session Lifecycle

Mobifys completely isolates **User** and **Admin** sessions so an admin and a customer can even be logged in simultaneously in the same browser without colliding.

### Cookie & Token Isolation (`backend/src/services/auth/tokenService.js`)
| Scope | Access Cookie | Refresh Cookie (scoped path) | Secrets Used |
| :--- | :--- | :--- | :--- |
| **User** | `mobifys_user_access_token` | `mobifys_user_refresh_token` (`/api/user/auth`) | `JWT_USER_*_SECRET` |
| **Admin** | `mobifys_admin_access_token` | `mobifys_admin_refresh_token` (`/api/admin/auth`) | `JWT_ADMIN_*_SECRET` |

- Cookies are `HttpOnly`, `SameSite: 'lax'`, and `Secure` in production.
- **Rotating Refresh Tokens**: Refresh tokens are hashed (`SHA-256`) and stored in the `RefreshToken` collection with a `familyId` and TTL expiration. Using a refresh token issues a new pair and revokes the old token.
- **Password Change Invalidation**: `authMiddleware.js` compares the token's `iat` against `user.passwordChangedAt` so old tokens are rejected after a password reset/change.

### Automatic Refresh & Block Enforcement (`frontend/src/api/axiosInstance.js`)

```mermaid
sequenceDiagram
    participant UI as React Component
    participant Ax as axiosInstance
    participant API as Backend API

    UI->>Ax: Request (e.g. GET /user/cart)
    Ax->>API: Sends HttpOnly access cookie
    alt Access Token Expired (401)
        API-->>Ax: 401 Unauthorized
        Ax->>API: POST /user/auth/refresh (single-flight lock)
        API-->>Ax: New access & refresh cookies
        Ax->>API: Retries original request
        API-->>UI: 200 OK
    else User Blocked by Admin (403 ACCOUNT_BLOCKED)
        API-->>Ax: 403 { code: "ACCOUNT_BLOCKED" }
        Ax->>UI: Clears Redux state, shows toast, fires account-blocked-logout
    end
```

### User Auth Flows
- **Signup + OTP Verification**: `POST /api/user/auth/signup` creates an `unverified` user (supports optional `referralCode`), hashes a 6-digit OTP into `Otp` (`purpose: 'signup'`), and emails it via `emailService.js`. `POST /api/user/auth/verify-signup-otp` marks the user `active` and logs them in.
- **Login**: `POST /api/user/auth/login` verifies password with `bcryptjs` (supports `keepSignedIn` for 30-day refresh cookies vs 7-day). If unverified, triggers resend flow; if blocked, returns `403`.
- **Google OAuth 2.0**: `GET /api/user/auth/google` -> Passport Google consent -> `/api/user/auth/google/callback` creates or links a `user` account, sets cookies, and redirects to the frontend.
- **Forgot / Reset Password**: `POST /api/user/auth/forgot-password` -> `verify-otp` -> `reset-password` (updates `passwordHash`, sets `passwordChangedAt`, revokes tokens).

### Admin Auth Flow
- Dedicated endpoints under `/api/admin/auth/*` (`login`, `forgot-password`, `verify-otp`, `reset-password`, `refresh`, `me`, `logout`).
- Only accounts with `role === 'admin'` can authenticate here.

---

## 6. Storefront & Customer Workflows (`frontend/src/routes/userRoutes.js`)

All customer pages render inside **`UserLayout.jsx`**, which provides:
- Top bar with brand logo, live catalog search bar, default delivery address indicator (`DELIVER TO`), wishlist counter badge, account dropdown (or Login pill), and Redux cart badge.
- Dynamic category navigation subnav fetched from `GET /api/user/categories` (automatically hidden on auth pages).
- Global Sign Out confirmation modal and Footer.

### Public Storefront Pages
| Route | Page Component | What It Does |
| :--- | :--- | :--- |
| `/` | `HomePage.jsx` | Interactive **Three.js 3D Hero Carousel** (`HeroCarousel.jsx` + `heroScenes/` for humanoids, quadrupeds, vacuums, toys), featured categories, and curated products. |
| `/products` | `ProductListingPage.jsx` | Full robotics catalog synced with URL search params (`search`, `category`, `brand`, `tier`, `minPrice`, `maxPrice`, `sort`, `page`), grid/list toggle, and dynamic sidebar filters from `GET /api/products/filters`. |
| `/products/:idOrSlug` | `ProductDetailsPage.jsx` | Product gallery with zoom (`react-inner-image-zoom`), color/tier variant selector (`colorSwatches.js`), stock/price display, available coupons (`GET /api/user/coupons/available`), wishlist toggle, add-to-cart, and customer reviews (`POST /api/products/:idOrSlug/reviews`). |
| `/about`, `/contact`, `/privacy-policy`, `/terms` | `AboutPage`, `ContactPage`, `PrivacyPolicyPage`, `TermsPage` | Informational & legal pages (`support` redirects to `/contact`). |

### Protected User Account & Shopping Pages (`ProtectedUserRoute`)
Before rendering any route inside `ProtectedUserRoute` (`RouteGuards.jsx`), the guard re-verifies the user via `GET /api/user/auth/me` and blocks access if the user is unauthenticated or blocked.

- **Account Layout (`UserAccountLayout.jsx`)**: Sidebar navigation + breadcrumb bar for `/profile/*` routes:
  - `/profile` (`ProfilePage.jsx`): Edit profile details and upload/crop avatar (`PUT /api/user/profile`).
  - `/profile/security` (`AccountSecurityPage.jsx`): Change password (`PUT /api/user/profile/change-password`) and 2-step OTP email update (`request-current-email-otp` -> `verify-current-email` -> `request-email-change` -> `verify-email-change`).
  - `/profile/addresses`, `/new`, `/edit/:id` (`ManageAddressesPage.jsx`, `AddressFormPage.jsx`): Full CRUD for Indian delivery addresses (`/api/user/addresses/*`), including PIN code lookup (`/pincode/:pin`) and default address selection. Fires `addresses-updated` event so `UserLayout` header updates immediately.
  - `/profile/wishlist` (`WishlistPage.jsx`): View saved items (`GET /api/user/wishlist`), remove items (`POST /api/user/wishlist/toggle`), or move directly to cart (`POST /api/user/cart/add`).
  - `/profile/wallet` (`WalletPage.jsx`): Displays wallet balance (`walletBalance`) and wallet usage info.
  - `/profile/referral` (`ReferAndEarnPage.jsx`): Displays and copies the user's unique `MOB-XXXXXX` referral code.
  - `/profile/orders` (`ComingSoonPage.jsx`): Placeholder page for upcoming order history.
- **Shopping Cart & Checkout**:
  - `/cart` (`CartPage.jsx`): Manages cart items (`GET /api/user/cart`, `PATCH /api/user/cart/update`, `DELETE /api/user/cart/remove/:productId`), checks availability/stock limits, applies promo coupons (`POST /api/user/coupons/apply`), and validates readiness (`POST /api/user/cart/validate-checkout`).
  - `/checkout` (`CheckoutPage.jsx`): Address selection, order summary, and coupon verification ahead of checkout completion.

---

## 7. Admin Console Workflows (`frontend/src/routes/adminRoutes.js`)

Protected by `ProtectedAdminRoute` and wrapped in **`AdminLayout.jsx`** (dark sidebar navigation, breadcrumb topbar, admin profile pill, and logout modal).

### Built Admin Modules
| Route | Page Component | Key Capabilities |
| :--- | :--- | :--- |
| `/admin/login`, `/admin/forgot-password` | `AdminLoginPage`, `AdminForgotPasswordPage` | Dedicated admin authentication and OTP password reset. |
| `/admin/profile` | `AdminProfilePage.jsx` | View/update admin name, phone, avatar, and password (`/api/admin/profile`). |
| `/admin/users` | `UsersListPage.jsx` | User stats cards (Total, Active, Blocked), search, status filter, sort (`MobifysSelect`), block/unblock modal (`BlockConfirmModal`), pagination + inline **`PageLimitInput`** (`• 10 / page`). |
| `/admin/users/:id` | `UserDetailsPage.jsx` | Inspect user profile, wallet, referral info, saved addresses, and toggle block status. |
| `/admin/categories` | `CategoriesListPage.jsx` | Search, status filter, active/inactive toggle switch, soft delete modal, pagination + **`PageLimitInput`** (`• 10 / page`). |
| `/admin/categories/new`, `/edit/:id` | `CategoryFormPage.jsx` | Create/edit category with slug, description, visibility, and cropped image upload (`ImageCropperModal`). |
| `/admin/categories/:id` | `CategoryDetailsPage.jsx` | Inspect category metadata and search linked products. |
| `/admin/products` | `ProductsListPage.jsx` | Search (name/brand/SKU), category & stock filters, status switch, delete confirmation modal, pagination + **`PageLimitInput`** (`• 8 / page`). |
| `/admin/products/new`, `/edit/:id` | `ProductFormPage.jsx` | Rich product editor supporting up to 24 images, color image groups, tier descriptions, highlights, regular/sale pricing, and multi-variant (color × tier) SKU/stock management. |
| `/admin/coupons` | `CouponsPage.jsx` | Search coupons, create/edit modal (code, percentage/flat discount, min order, max cap, expiry), status toggle, soft delete, pagination + **`PageLimitInput`** (`• 10 / page`). |
| `/admin/privacy-policy`, `/admin/terms` | `PrivacyPolicyPage`, `TermsPage` | Rendered inside `AdminLegalShell` (uses `AdminLayout` when logged in, public admin shell otherwise). |

### Placeholder / Upcoming Admin Modules
- `/admin/dashboard`: Currently renders `'Dashboard Overview'` placeholder.
- `/admin/*` (including `/admin/brands`, `/admin/orders`, `/admin/returns`, `/admin/referrals`, `/admin/reports` linked in `AdminLayout` sidebar): Falls back to `'Module coming soon'`.

### Shared Custom Controls
- **`MobifysSelect`** (`components/common/MobifysSelect.jsx`): Custom accessible dropdown used across toolbars and forms.
- **`PageLimitInput`** (`components/common/PageLimitInput.jsx`): Minimal ghost-underline custom page limit control (`[limit] / page`, range `1–100`) shown beside `"Showing X–Y of Z ..."` on all built admin list tables (`Products`, `Categories`, `Coupons`, `Users`).
- **`OtpInput`** (`components/common/OtpInput.jsx`) & **`OrbitLoader`** (`components/common/OrbitLoader.jsx`): Reusable 6-digit OTP input and delayed loading spinner.

---

## 8. File Uploads & Email Infrastructure

### Image Uploads (`uploadMiddleware.js` + `s3Service.js`)
1. Multer accepts image files in memory (`5 MB` max per file; `upload.single(...)` for profiles/categories, `upload.array('images', 24)` for products).
2. `s3Service.js` checks `hasValidAwsConfig()` (`AWS_ACCESS_KEY_ID` starting with `AKIA`, `AWS_SECRET_ACCESS_KEY`, `AWS_BUCKET_NAME`):
   - **If AWS S3 is configured**: Uploads to S3 and returns `https://<bucket>.s3.<region>.amazonaws.com/<folder>/<random>.ext`.
   - **If AWS S3 is not configured**: Falls back automatically to saving inside `backend/uploads/<folder>/` and returns `/uploads/<folder>/<random>.ext` (served statically by Express and proxied by Vite).
3. Replacing or deleting an image automatically cleans up the previous file in S3 or local `uploads/`.

### Email Service (`emailService.js` + `emailTemplates.js`)
- Uses **Nodemailer** (`EMAIL_USER`, `EMAIL_PASS`) with styled HTML templates in `emailTemplates.js` to send 6-digit OTPs for user signup, user password reset, 2-step email change verification, and admin password reset.

---

## 9. Complete API Reference (`/api`)

| Prefix | Auth | Endpoints |
| :--- | :--- | :--- |
| **`/api/health`** | Public | `GET /` (API health check) |
| **`/api/user/auth`** | Public / User | `POST /signup`, `POST /verify-signup-otp`, `POST /resend-otp`, `POST /login`, `POST /refresh`, `POST /forgot-password`, `POST /verify-otp`, `POST /reset-password`, `GET /me`, `POST /logout`, `GET /google`, `GET /google/callback` |
| **`/api/user/profile`** | `protectUser` | `GET /`, `PUT /` (multipart `profileImage`), `POST /request-current-email-otp`, `POST /verify-current-email`, `POST /request-email-change`, `POST /verify-email-change`, `PUT /change-password` |
| **`/api/user/addresses`** | `protectUser` | `GET /`, `GET /pincode/:pin`, `POST /`, `PUT /:id`, `DELETE /:id` |
| **`/api/user/categories`** | Public | `GET /` |
| **`/api/user/products`** & **`/api/products`** | Public / User | `GET /`, `GET /filters`, `GET /:idOrSlug`, `POST /:idOrSlug/reviews` (`protectUser`) |
| **`/api/user/cart`** | `protectUser` | `GET /`, `POST /add`, `PATCH /update`, `DELETE /remove/:productId`, `POST /validate-checkout` |
| **`/api/user/wishlist`** | `protectUser` | `GET /`, `POST /toggle` |
| **`/api/user/coupons`** | Public / User | `GET /available`, `POST /apply` (`protectUser`) |
| **`/api/admin/auth`** | Public / Admin | `POST /login`, `POST /refresh`, `POST /forgot-password`, `POST /verify-otp`, `POST /reset-password`, `GET /me`, `PUT /profile`, `POST\|PUT /update-password`, `POST /logout` |
| **`/api/admin/profile`** | `protectAdmin` | `GET /`, `PUT /` (multipart `profileImage`), `PUT /change-password` |
| **`/api/admin/users`** | `protectAdmin` + `adminOnly` | `GET /`, `GET /:id`, `PATCH /:id/toggle-block` |
| **`/api/admin/categories`** | `protectAdmin` + `adminOnly` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/toggle-status`, `DELETE /:id` |
| **`/api/admin/products`** | `protectAdmin` + `adminOnly` | `GET /`, `GET /:id`, `POST /` (up to 24 images), `PUT /:id`, `PATCH /:id/toggle-status`, `DELETE /:id` |
| **`/api/admin/coupons`** | `protectAdmin` + `adminOnly` | `GET /`, `POST /`, `PUT /:id`, `PATCH /:id/toggle-status`, `DELETE /:id` |

---

## 10. Running the Project Locally

### 1. Backend (`http://localhost:3001`)
```powershell
cd backend
npm install
Copy-Item .env.example .env
# Fill MONGO_URI, 5 distinct 32+ char secrets (JWT_* and COOKIE_SECRET), and optional EMAIL/GOOGLE/AWS keys
npm run seed    # Creates default admin: admin@mobifys.in / Admin@123
npm run dev     # Starts nodemon server.js
```

### 2. Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm install
npm run dev     # Starts Vite dev server and proxies /api and /uploads to :3001
```

### Useful Verification Commands
- **Frontend Lint**: `npm --prefix frontend run lint`
- **Frontend Production Build**: `npm --prefix frontend run build`
- **Backend Production Start**: `npm --prefix backend run start`
