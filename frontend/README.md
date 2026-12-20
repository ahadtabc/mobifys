# Mobifys Frontend

React (Vite) storefront + admin console for Mobifys. Talks to the Express API in `../backend` via the `/api` base URL (Vite proxy in dev) with HttpOnly-cookie auth — tokens are never stored in web storage.

## Setup

Requires Node >= 22.

```powershell
npm install
npm run dev   # http://localhost:5173 (proxies /api and /uploads to http://localhost:3001)
```

Optional environment overrides (see `.env.example`):

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | API base URL (default `/api`, i.e. the dev proxy) |
| `VITE_R2_PUBLIC_URL` | Public Cloudflare R2 base URL for image fallbacks |
| `VITE_PROXY_TARGET` | Dev/preview proxy target (default `http://localhost:3001`) |

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build to `dist/` (manual vendor chunks: react, state, icons, three) |
| `npm run lint` | ESLint |
| `npm run preview` | Preview the production build (with the same API proxy) |

## Structure

```text
src/
  api/          Axios instance: single-flight token refresh, blocked-account forced logout, catalog-mutation events
  components/   admin layout/modals, common UI (selects, loaders, OTP input), user layout/home/catalog
  pages/        admin/ (auth, brands, categories, coupons, inventory, orders, products, profile, reviews, users)
                user/ (auth, catalog, cart/checkout, account/profile/orders/addresses)
                shared/ (404, privacy, terms)
  redux/        store + auth/cart slices (session state only; tokens stay in HttpOnly cookies)
  routes/       route configs (lazy pages) + ProtectedUserRoute / ProtectedAdminRoute guards
  utils/        api cache, live catalog sync (SSE), formatters, validation, invoice download, prefetch
```

Notes:

- Routes are code-split with `React.lazy`; the Three.js hero scenes load via dynamic `import()` so the 3D bundle is not in the initial download.
- Styling is hand-written modular CSS per component/page (no CSS framework).
- Unauthenticated users hitting protected pages are redirected to `/login` (or `/admin/login`); blocked accounts are force-logged-out with a toast.
