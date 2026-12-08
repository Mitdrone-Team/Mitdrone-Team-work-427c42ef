# MITDrone Technical Handover Audit Report

**Date:** 2026-12-07  
**Auditor:** Senior Software Architect / Full-Stack Engineer  
**Repository:** `Mitdrone-Team-work-427c42ef` (monorepo)  
**Branch:** `main`  
**Commit:** `HEAD`

---

## 1. Executive Summary

MITDrone is a **frontend-only** Nigerian drone e-commerce marketplace monorepo containing three Next.js 15 applications (Marketplace, Vendor Dashboard, Admin Dashboard) backed by **Mock Service Worker (MSW)** handlers for development and demonstration. The project is **not connected to a production backend** — all API interactions are intercepted by in-memory mocks. The live backend specification exists at `https://mitdrone.vercel.app/docs/openapi.json` but diverges significantly from the frontend SDK contract.

**Key Findings:**

| Aspect                       | Status                                           |
| ---------------------------- | ------------------------------------------------ |
| Build (all 3 apps)           | ✅ Passing                                       |
| TypeScript type-check        | ✅ Passing                                       |
| Unit/integration tests       | ✅ 182 tests passing                             |
| Lint (import order warnings) | ⚠️ Failing on `--max-warnings=0` (non-blocking)  |
| Backend API integration      | 🔴 **Mock-only**; significant contract gaps      |
| Authentication               | Mock JWT + `mitdrone_session` cookie (demo only) |
| Payment integration          | Mock Stripe + Paystack; no live charges          |

**Critical Blockers for Production:**

1. **No backend implementation** — the live OpenAPI spec documents 57 operations with undocumented `{}` response bodies
2. **CSRF token acquisition undocumented** — authenticated mutations fail closed without it
3. **Domain model mismatch** — frontend uses `Vendor`/`Product`; backend uses `Organization`/`Offer`/`Asset`
4. **Missing vendor product creation** — backend requires `productId` for offers; no vendor-facing product-create endpoint exists
5. **Checkout flow divergence** — backend is reservation-driven; frontend is cart-driven

---

## 2. Project Overview

### 2.1 Purpose

MITDrone is a three-sided marketplace platform for drones and drone services in Nigeria:

- **Marketplace** (port 3000) — Customer-facing storefront for browsing, purchasing, renting drones
- **Vendor Dashboard** (port 3001) — Vendor portal for product management, orders, inventory, payouts
- **Admin Dashboard** (port 3002) — Administrative console for vendor approval, product moderation, disputes, payouts

### 2.2 Architecture Style

- **Monorepo** managed by Turborepo 2.x
- **Frontend-only** — no backend code in this repository
- **Shared packages** for types, SDK, auth, UI, mocks, utilities, data, config
- **MSW-based mocking** — all API calls intercepted in development
- **Next.js 15 App Router** with React 19, Server Components

### 2.3 Deployment Target

- Vercel (three separate projects)
- Production domains: `mitdrone.vercel.app` (marketplace), subdomains for dashboards
- `NEXT_PUBLIC_ENABLE_MOCKS=false` + real `NEXT_PUBLIC_API_URL` required for staging/production

---

## 3. Repository and Folder Structure

```
Mitdrone-Team-work-427c42ef/
├── apps/
│   ├── marketplace-web/      # Customer marketplace (port 3000)
│   │   ├── src/
│   │   │   ├── app/              # Next.js App Router pages (30+ routes)
│   │   │   ├── components/       # Feature-organized components
│   │   │   ├── lib/              # Query parsing, env, normalization, SEO, Paystack
│   │   │   ├── stores/           # Zustand: cart, wishlist, UI state
│   │   │   ├── mocks/            # MSW worker initialization
│   │   │   └── test-utils.tsx
│   │   ├── public/               # Static assets (drone images by category)
│   │   ├── e2e/                  # Playwright tests
│   │   └── package.json
│   ├── vendor-dashboard/     # Vendor portal (port 3001)
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── (auth)/login,register
│   │   │   │   └── (dashboard)/analytics,inventory,onboarding,orders,payouts,products,rentals,services,settings
│   │   │   ├── components/       # Feature-organized (analytics, auth, dashboard, etc.)
│   │   │   ├── lib/              # Server API, forms, hooks, money, vendor normalization
│   │   │   ├── stores/           # Zustand: sidebar state
│   │   │   └── mocks/
│   │   └── package.json
│   └── admin-dashboard/      # Admin console (port 3002)
│       ├── src/
│       │   ├── app/
│       │   │   ├── login
│       │   │   └── (console)/audit-logs,dashboard,disputes,orders,payouts,products,settings,users,vendors
│       │   ├── components/       # Feature-organized (audit, auth, dashboard, disputes, etc.)
│       │   ├── lib/
│       │   ├── stores/
│       │   └── mocks/
│       └── package.json
├── packages/
│   ├── auth/                 # AuthController, provider, guards, roles, token-store, mock-JWT
│   ├── config/               # Shared ESLint, Prettier, Tailwind, TSConfig presets
│   ├── data/                 # Seed data, faker, Cloudinary URL generation
│   ├── mocks/                # MSW handlers (auth, admin, backend, catalog, seller, services, shop), DB, tokens
│   ├── sdk/                  # ApiClient, endpoints (public, seller, admin, backend), hooks, query keys, idempotency
│   ├── types/                # All domain types, Zod schemas, route patterns, backend DTOs/routes
│   ├── ui/                   # Radix-based component library (40+ components), charts, theme, form utilities
│   └── utils/                # Formatters, validators, JWT decode, CSV/PDF, slugify, constants
├── scripts/
│   ├── generate-openapi.mjs  # Generates docs/openapi.yaml from SDK types
│   └── run-e2e.mjs           # Playwright E2E runner
├── docs/
│   ├── api-contract.md
│   ├── API-INTEGRATION-TRACKER.md
│   ├── backend-handoff.md
│   ├── backend-integration-matrix.md
│   ├── BACKEND-REVIEW-NOTES.md
│   ├── content-signoff.md
│   └── openapi.yaml
├── turbo.json                # Turborepo pipeline config
├── tsconfig.base.json        # Base TypeScript config with path aliases
├── package.json              # Root workspace config
└── .env.example              # Root environment template
```

### 3.2 Key Directory Responsibilities

| Directory                         | Responsibility                                                                           |
| --------------------------------- | ---------------------------------------------------------------------------------------- |
| `packages/types/src/routes.ts`    | **Single source of truth** for all API route patterns — shared by SDK and MSW            |
| `packages/sdk/src/endpoints/`     | SDK endpoint definitions (public, seller, admin, backend-native)                         |
| `packages/sdk/src/hooks/`         | TanStack Query hooks for every endpoint                                                  |
| `packages/mocks/src/handlers/`    | MSW request handlers mirroring backend spec                                              |
| `packages/mocks/src/db.ts`        | In-memory seed database (users, vendors, products, orders, etc.)                         |
| `packages/auth/src/controller.ts` | `AuthController` — session restore, login, logout, CSRF management                       |
| `packages/auth/src/guards.tsx`    | Client-side route guards (`RequireAuth`, `GuestOnly`, `withVendorAuth`, `withAdminAuth`) |
| `apps/*/src/lib/env.ts`           | Type-safe environment validation via `@t3-oss/env-nextjs`                                |

---

## 4. Technology Stack and Dependencies

### 4.1 Production Dependencies (by category)

| Category              | Technologies                                                                                                                                             | Versions              |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| **Language**          | TypeScript                                                                                                                                               | 5.7.2                 |
| **Framework**         | Next.js (App Router)                                                                                                                                     | 15.1.0                |
| **Runtime**           | React                                                                                                                                                    | 19.0.0                |
| **Package Manager**   | npm                                                                                                                                                      | 10.9.2                |
| **Node.js**           | >= 20.11.0                                                                                                                                               | —                     |
| **Styling**           | Tailwind CSS                                                                                                                                             | 3.4.16                |
| **UI Primitives**     | Radix UI (Accordion, Avatar, Checkbox, Dialog, DropdownMenu, Label, NavigationMenu, Popover, RadioGroup, Select, Separator, Slot, Switch, Tabs, Tooltip) | 1.1.x–2.1.x           |
| **Component Library** | Custom `@mitdrone/ui` (40+ components) + class-variance-authority, clsx, tailwind-merge                                                                  | —                     |
| **Forms**             | React Hook Form                                                                                                                                          | 7.54.0                |
| **Validation**        | Zod                                                                                                                                                      | 3.24.1                |
| **State Management**  | Zustand                                                                                                                                                  | 5.0.2                 |
| **Data Fetching**     | TanStack React Query                                                                                                                                     | 5.62.7                |
| **Tables**            | TanStack React Table                                                                                                                                     | 8.20.6                |
| **Auth**              | Custom cookie-based + MSW mock JWT                                                                                                                       | —                     |
| **Payments**          | Stripe JS / React Stripe JS, Paystack                                                                                                                    | 5.4.0 / 3.1.1         |
| **Date/Time**         | date-fns, React Day Picker                                                                                                                               | 4.1.0 / 9.4.4         |
| **Icons**             | Lucide React                                                                                                                                             | 0.468.0               |
| **Charts**            | Recharts                                                                                                                                                 | 2.15.0                |
| **Rich Text**         | TipTap (vendor dashboard only)                                                                                                                           | 2.10.3                |
| **Search/Command**    | cmdk                                                                                                                                                     | 1.0.4                 |
| **Notifications**     | Sonner                                                                                                                                                   | 1.7.1                 |
| **PDF/Export**        | jsPDF, jsPDF-AutoTable, PapaParse                                                                                                                        | 2.5.2 / 3.8.4 / 5.4.1 |
| **Image/Asset**       | Cloudinary URL Gen                                                                                                                                       | 1.22.1                |

### 4.2 Development Dependencies

| Tool       | Version | Purpose                                                                     |
| ---------- | ------- | --------------------------------------------------------------------------- |
| Turbo      | 2.3.0   | Monorepo build orchestration                                                |
| ESLint     | 8.57.1  | Linting (with `next/core-web-vitals`, `typescript-eslint`, `import` plugin) |
| Prettier   | 3.4.1   | Formatting (with Tailwind plugin)                                           |
| Vitest     | 2.1.8   | Unit/integration testing (jsdom)                                            |
| Playwright | 1.64.1  | E2E testing (Chromium)                                                      |
| MSW        | 2.6.8   | API mocking (browser + Node)                                                |
| Husky      | 9.1.7   | Git hooks (lint-staged)                                                     |
| TypeScript | 5.7.2   | Type checking                                                               |

### 4.3 Environment Requirements

```bash
Node.js >= 20.11.0
npm >= 10.0.0
```

---

## 5. System Architecture

### 5.1 Monorepo Dependency Graph

```mermaid
graph TD
    subgraph Apps
        MW[marketplace-web<br/>port 3000]
        VD[vendor-dashboard<br/>port 3001]
        AD[admin-dashboard<br/>port 3002]
    end

    subgraph Shared_Packages
        AUTH[@mitdrone/auth]
        SDK[@mitdrone/sdk]
        TYPES[@mitdrone/types]
        UI[@mitdrone/ui]
        UTILS[@mitdrone/utils]
        MOCKS[@mitdrone/mocks]
        DATA[@mitdrone/data]
        CONFIG[@mitdrone/config]
    end

    MW --> AUTH
    MW --> SDK
    MW --> TYPES
    MW --> UI
    MW --> UTILS
    MW --> MOCKS
    MW --> DATA
    MW --> CONFIG

    VD --> AUTH
    VD --> SDK
    VD --> TYPES
    VD --> UI
    VD --> UTILS
    VD --> MOCKS
    VD --> DATA
    VD --> CONFIG

    AD --> AUTH
    AD --> SDK
    AD --> TYPES
    AD --> UI
    AD --> UTILS
    AD --> MOCKS
    AD --> DATA
    AD --> CONFIG

    AUTH --> SDK
    AUTH --> TYPES
    AUTH --> UI
    AUTH --> UTILS
    AUTH --> MOCKS

    SDK --> TYPES
    SDK --> UTILS

    MOCKS --> DATA
    MOCKS --> TYPES
    MOCKS --> UTILS

    DATA --> TYPES
    DATA --> UTILS

    UI --> UTILS
```

### 5.2 Request Flow Architecture

```mermaid
sequenceDiagram
    participant Browser
    participant NextJS as Next.js App (RSC/Client)
    participant SDK as @mitdrone/sdk (ApiClient)
    participant MSW as MSW Worker / mockFetch
    participant Backend as Real Backend (when mocks off)

    Note over Browser,Backend: Mock Mode (NEXT_PUBLIC_ENABLE_MOCKS=true)
    Browser->>NextJS: User action
    NextJS->>SDK: api.catalog.products() / useProducts()
    SDK->>ApiClient: request()
    ApiClient->>MSW: fetch(url, {credentials:'include'})
    MSW->>MSW: Handle via handlers/*.ts
    MSW->>SDK: Mock Response
    SDK->>NextJS: Typed data

    Note over Browser,Backend: Production Mode (mocks off)
    Browser->>NextJS: User action
    NextJS->>SDK: api.backend.catalog.offers()
    SDK->>ApiClient: request()
    ApiClient->>Backend: fetch(API_URL, {credentials:'include', headers:{x-csrf-token}})
    Backend->>SDK: Real Response
    SDK->>NextJS: Typed data
```

### 5.3 Application-to-Backend Relationships

| Application          | Backend Communication                                                                                           | Mock Strategy                                                          |
| -------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| **Marketplace**      | `publicEndpoints` (catalog, checkout, account, live, content) + `backendEndpoints` (auth, reservations, orders) | Browser: MSW Service Worker<br/>Server Components: `mockFetch` adapter |
| **Vendor Dashboard** | `sellerEndpoints` + `backendEndpoints` (vendor offers, inventory, reservations)                                 | Browser SDK calls → `mockFetch` handler (cross-origin safe)            |
| **Admin Dashboard**  | `adminEndpoints` + `backendEndpoints` (org review, staff catalog)                                               | Browser SDK calls → `mockFetch` handler (cross-origin safe)            |

---

## 6. Authentication, Authorization and Security Audit

### 6.1 Authentication Implementation

**Current State: Mock-only (development/demo)**

| Component            | Implementation                                                                                                                                 | Production Ready?                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Session Storage**  | HTTP-only `mitdrone_session` cookie (mock) + in-memory JWT mirror to localStorage (mock mode only)                                             | ❌ Mock JWT secret; no rotation                   |
| **Login**            | `POST /auth/login` → returns `{user, tokens, csrfToken}` + sets cookie                                                                         | ⚠️ CSRF token source undocumented in backend spec |
| **Registration**     | `POST /auth/register` → 202, email verification required                                                                                       | ⚠️ Verification flow mock-only                    |
| **Session Restore**  | `GET /auth/session` on app mount → `AuthController.reloadUser()`                                                                               | ⚠️ Response shape `{}` in spec                    |
| **Logout**           | `POST /auth/logout` (CSRF required) + `logoutAll`                                                                                              | ✅ Best-effort backend call                       |
| **Password Reset**   | Forgot → Reset flow with 43-char tokens                                                                                                        | ✅ Mock-implemented                               |
| **Role Enforcement** | `AuthController.allowedRoles` per app (marketplace: `customer`, vendor: `vendor_owner`/`vendor_staff`, admin: `admin`/`super_admin`/`support`) | ✅ Client-side only; server must enforce          |

### 6.2 AuthController Details (`packages/auth/src/controller.ts`)

```typescript
// Key behaviors:
- mockMode: true → mirrors access token to localStorage for page reload survival
- mockMode: false → relies solely on httpOnly cookie; no Web Storage access
- CSRF token captured from login/session response → configured on ApiClient
- onAuthFailure → expires local state, calls onSessionExpired callback
- allowedRoles allowlist → throws 403 "wrong_app" if role mismatched
```

### 6.3 Authorization (Client-Side Guards)

| Guard            | Location                    | Roles Allowed                       |
| ---------------- | --------------------------- | ----------------------------------- |
| `RequireAuth`    | `@mitdrone/auth/guards.tsx` | Any authenticated (or `roles` prop) |
| `GuestOnly`      | `@mitdrone/auth/guards.tsx` | Unauthenticated only                |
| `withVendorAuth` | `@mitdrone/auth/guards.tsx` | `vendor_owner`, `vendor_staff`      |
| `withAdminAuth`  | `@mitdrone/auth/guards.tsx` | `admin`, `super_admin`, `support`   |

**⚠️ Critical:** These are **client-side UX guards only**. Production requires Next.js middleware gating routes via the `mitdrone_session` cookie.

### 6.4 Permission Model (`packages/auth/src/roles.ts`)

```typescript
Permissions (frontend-enforced):
- vendor.bank.edit        → vendor_owner
- vendor.settings.edit    → vendor_owner
- admin.read              → admin, super_admin, support
- admin.write             → admin, super_admin
- admin.disputes.handle   → admin, super_admin, support
- admin.settings.edit     → super_admin
- admin.roles.edit        → super_admin
```

### 6.5 Security Mechanisms Status

| Mechanism                                      | Status                            | Notes                                   |
| ---------------------------------------------- | --------------------------------- | --------------------------------------- |
| HTTP-only session cookie                       | ✅ Mock implemented               | Backend must issue Secure, SameSite=Lax |
| CSRF protection (x-csrf-token)                 | ⚠️ Fail-closed in SDK             | **Backend token source undocumented**   |
| Credentials: include                           | ✅ Always sent                    | Required for cookie auth                |
| Role-based route guards                        | ✅ Client-side                    | Server must enforce                     |
| Vendor scope enforcement                       | ✅ URL `:vendorId` checked in MSW | Backend must verify org membership      |
| XSS protection (no token in localStorage prod) | ✅ Design                         | Mock mode only mirrors token            |
| Password policy                                | ✅ Zod minLength 15               | Mock only                               |

### 6.6 Known Security Gaps

1. **CSRF token acquisition undocumented** — `ApiClient` throws `csrf_token_unavailable` if `getCsrfToken` not configured
2. **No middleware** — protected HTML served to anonymous users in production build
3. **Mock JWT secret** — `packages/auth/src/mock-jwt.ts` uses hardcoded secret; must not reach production
4. **No rate limiting** — backend responsibility
5. **No audit logging of auth events** — backend responsibility

---

## 7. Backend API Integration Audit

### 7.1 Live Backend Specification

- **OpenAPI URL:** `https://mitdrone.vercel.app/docs/openapi.json`
- **Base Path:** `/api/v1` (health at `/health/*`)
- **Security:** `mitdrone_session` cookie + `x-csrf-token` on authenticated mutations
- **Operations:** 57 documented
- **Response Bodies:** All `{}` (undocumented) — **requires backend confirmation**

### 7.2 Frontend SDK Endpoint Inventory

The SDK maintains **two parallel endpoint sets**:

| Set                   | File                                 | Purpose                               | Backend Alignment                   |
| --------------------- | ------------------------------------ | ------------------------------------- | ----------------------------------- |
| **Frontend Contract** | `public.ts`, `seller.ts`, `admin.ts` | Original mock/demo API design         | ❌ **Diverges** from live spec      |
| **Backend-Native**    | `backend.ts`                         | Direct mapping from live OpenAPI spec | ✅ **Matches** live spec paths/DTOs |

### 7.3 Integration Status by Domain (from `API-INTEGRATION-TRACKER.md`)

| Domain            | Live Spec Ops | Frontend SDK (backend.ts) | Hooks | UI Integration          | Status          |
| ----------------- | ------------- | ------------------------- | ----- | ----------------------- | --------------- |
| **Auth**          | 11            | 11                        | 11    | 11                      | ✅ Complete     |
| **Health**        | 2             | 2                         | 2     | 2 (admin badge)         | ✅ Complete     |
| **Organizations** | 8             | 8                         | 8     | 6 (no org list/detail)  | ✅ Partial      |
| **Org Review**    | 3             | 3                         | 3     | 3                       | ✅ Complete     |
| **Catalog**       | 3             | 3                         | 3     | 3                       | ✅ Complete*    |
| **Vendor Offers** | 5             | 5                         | 5     | 3 (create/edit blocked) | ⚠️ Partial      |
| **Inventory**     | 11            | 11                        | 11    | 11                      | ✅ Complete     |
| **Reservations**  | 5             | 5                         | 5     | 5                       | ✅ Complete     |
| **Orders**        | 4             | 4                         | 4     | 4                       | ✅ Complete     |
| **Staff Catalog** | 5             | 5                         | 5     | 5                       | ✅ Complete     |
| **Payments**      | 2             | 2                         | 0     | 0                       | ⚠️ Webhook only |

_\* Catalog responses use defensive normalizers due to undocumented `{}` bodies_

### 7.4 Critical Contract Mismatches (from `backend-integration-matrix.md`)

| Frontend Concept                                          | Backend Concept                                               | Gap                                             |
| --------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------- |
| `Vendor` (flat)                                           | `Organization` + `Application` + `Membership`                 | No org/application flow in frontend             |
| `Product` + `listingType`                                 | `Offer` (mode: SALE/RENTAL) linked to `Product`               | Vendors cannot create products (no `productId`) |
| Cart-driven checkout (`/cart/quote`, `/checkout/confirm`) | Reservation-driven (`/reservations/{id}/checkout`, `/orders`) | Fundamentally different flows                   |
| `/me/*` account endpoints                                 | Top-level `/orders`, `/reservations`                          | Path prefix mismatch                            |
| Admin `/admin/vendors/*`, `/admin/products/*`             | Admin `/admin/organizations/*`, `/admin/offers/*`             | Different resource hierarchy                    |

### 7.5 CSRF Configuration Discrepancies

The SDK sets `csrf: true` on 8 endpoints where the OpenAPI spec does **not** list `x-csrf-token`:

| Endpoint                                          | SDK `csrf: true` | Spec Lists `x-csrf-token` |
| ------------------------------------------------- | ---------------- | ------------------------- |
| `POST /admin/organizations/{id}/review`           | Yes              | No                        |
| `POST /admin/organizations/{id}/suspend`          | Yes              | No                        |
| `POST /organizations/{orgId}/offers`              | Yes              | No                        |
| `PATCH /organizations/{orgId}/offers/{id}`        | Yes              | No                        |
| `POST /organizations/{orgId}/offers/{id}/submit`  | Yes              | No                        |
| `POST /organizations/{orgId}/offers/{id}/archive` | Yes              | No                        |
| `POST /admin/products`                            | Yes              | No                        |
| `POST /admin/offers/{id}/review`                  | Yes              | No                        |

**Impact:** These may fail with `csrf_token_unavailable` until backend documents token source.

### 7.6 Idempotency Requirements

| Endpoint             | Header                       | Status                   |
| -------------------- | ---------------------------- | ------------------------ |
| `POST /reservations` | `Idempotency-Key` (required) | ✅ SDK generates UUID v4 |
| `POST /orders`       | `Idempotency-Key` (required) | ✅ SDK generates UUID v4 |

**Note:** Spec lists both `idempotency-key` and `Idempotency-Key` — canonical form should be used.

### 7.7 API Integration Classification

| Stage                                       | Description                  | Count |
| ------------------------------------------- | ---------------------------- | ----- |
| 1. Endpoint exists in backend               | Live OpenAPI documents it    | 57    |
| 2. SDK function + request/response handling | `backend.ts` endpoints       | 57    |
| 3. TanStack Query hook exists               | `hooks/backend.ts`           | 57    |
| 4. Connected to real user workflow          | Used in app pages/components | ~55   |

**Two endpoints remain Partial (VO2, VO3):** Blocked by backend contract — `CreateOfferDto`/`UpdateOfferDto` require `productId` that vendors cannot create.

---

## 8. Functionality Audit by Application

### 8.1 Marketplace (Customer-Facing)

| Feature Area          | Routes                                                                                                                                          | Implementation Status                              | Backend Integration                                                       |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------- |
| **Home/Landing**      | `/`                                                                                                                                             | ✅ Complete (hero, featured, categories)           | Mock data                                                                 |
| **Product Catalog**   | `/shop`, `/products`, `/products/[slug]`, `/categories/[slug]`, `/brands/[slug]`, `/manufacturers/[slug]`                                       | ✅ Complete (listing, filters, search, pagination) | **Backend** (`backend.catalog.offers/products`)                           |
| **Product Detail**    | `/products/[slug]`                                                                                                                              | ✅ Complete (images, specs, reviews, add-to-cart)  | **Backend** (availability) + Mock (main content)                          |
| **Search**            | `/search`                                                                                                                                       | ✅ Complete (query, filters)                       | **Backend** (`backend.catalog.offers`)                                    |
| **Rentals**           | `/rent`, `/rent/[slug]`                                                                                                                         | ✅ Browse + request flow                           | Mock (rental listing UI only)                                             |
| **Services**          | `/services`, `/services/[slug]`, `/services/find`, `/services/apply`, `/services/post-project`, `/services/providers`                           | ✅ Complete (listings, requests, quotes)           | Mock                                                                      |
| **Cart**              | `/cart`                                                                                                                                         | ✅ Complete (add/remove/update, quote)             | Mock (`checkout.quote`)                                                   |
| **Checkout**          | `/checkout`, `/payment/complete`                                                                                                                | ✅ Complete (address, payment, confirmation)       | Mock (`checkout.confirm`, Stripe/Paystack mock)                           |
| **Authentication**    | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`                                                                   | ✅ Complete                                        | **Backend** (all auth endpoints)                                          |
| **User Account**      | `/account`, `/account/orders`, `/account/orders/[id]`, `/account/addresses`, `/account/referrals`, `/account/reservations`, `/account/projects` | ✅ Complete                                        | **Backend** (orders, reservations) + Mock (addresses, referrals)          |
| **Live Sessions**     | `/live`, `/live/[id]`                                                                                                                           | ⚠️ Placeholder player, mock chat/Q&A               | Mock                                                                      |
| **Content Pages**     | `/about/[slug]`, `/learn/[slug]`, `/support/[slug]`, `/compliance/[slug]`, `/trust-safety/[slug]`, `/business/[slug]`                           | ✅ Static content                                  | Mock                                                                      |
| **Sell/Apply**        | `/sell/apply`, `/sell/how-it-works`                                                                                                             | ✅ Vendor/service provider application forms       | **Backend** (`organizations.applications`, `serviceProviderApplications`) |
| **Vendors Directory** | `/vendors`, `/vendors/[slug]`                                                                                                                   | ✅ List + detail                                   | Mock                                                                      |

**Marketplace Backend Integration:** ~60% (shop, search, auth, orders, reservations, applications use backend-native SDK; cart, checkout, product detail main content, services, live, content pages remain mock)

### 8.2 Vendor Dashboard

| Feature Area           | Routes                                              | Implementation Status                                                                 | Backend Integration                                                                    |
| ---------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Auth**               | `/login`, `/register`                               | ✅ Complete (role-gated)                                                              | **Backend**                                                                            |
| **Onboarding**         | `/onboarding`                                       | ✅ Multi-step (KYC, bank, settings)                                                   | Mock (KYC, bank)                                                                       |
| **Dashboard Overview** | `/dashboard`                                        | ✅ KPIs, charts, recent activity                                                      | Mock                                                                                   |
| **Products/Offers**    | `/products`, `/products/new`, `/products/[id]/edit` | ✅ List, create, edit, submit, archive, bulk actions                                  | **Backend** (list, submit, archive) + ⚠️ **Blocked** (create/edit require `productId`) |
| **Inventory**          | `/inventory`                                        | ✅ Assets (create, update, block, release, calendar), stock init/adjust, rental terms | **Backend** (all inventory endpoints)                                                  |
| **Orders**             | `/orders`, `/orders/[id]`, `/orders/packing-slips`  | ✅ List, detail, status transitions, bulk, packing slips                              | **Backend** (list, detail, cancel) + Mock (status transitions)                         |
| **Payouts**            | `/payouts`                                          | ✅ List, balance, ledger                                                              | Mock                                                                                   |
| **Rentals**            | `/rentals`                                          | ⚠️ Placeholder "coming soon"                                                          | N/A                                                                                    |
| **Services**           | `/services`                                         | ✅ List, create, requests, quotes                                                     | Mock                                                                                   |
| **Settings**           | `/settings`                                         | ✅ Profile, team members (add/remove), bank, KYC                                      | **Backend** (team members) + Mock (profile, bank, KYC)                                 |

**Vendor Dashboard Backend Integration:** ~70% (products list/submit/archive, inventory, orders, team members use backend; create/edit products, payouts, settings, services, dashboard KPIs remain mock)

### 8.3 Admin Dashboard

| Feature Area           | Routes                        | Implementation Status                                                                      | Backend Integration                                               |
| ---------------------- | ----------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| **Auth**               | `/login`                      | ✅ Complete (role-gated)                                                                   | **Backend**                                                       |
| **Dashboard Overview** | `/dashboard`                  | ✅ GMV, active/pending vendors, orders, disputes, health badges                            | **Backend** (health live/ready) + Mock (counts)                   |
| **Vendors**            | `/vendors`, `/vendors/[id]`   | ✅ List, detail, approve/reject/suspend, orders, payouts, products                         | **Backend** (org review queue, review, suspend)                   |
| **Products**           | `/products`                   | ✅ Offer queue, approve/reject/flag, create product, checkout terms                        | **Backend** (offer queue, review, create product, checkout terms) |
| **Orders**             | `/orders`, `/orders/[id]`     | ✅ List, detail, refund                                                                    | **Backend** (list, detail, cancel) + Mock (refund)                |
| **Disputes**           | `/disputes`, `/disputes/[id]` | ✅ List, detail, assign, message, resolve (refund/no-refund)                               | Mock                                                              |
| **Payouts**            | `/payouts`                    | ✅ List, process, hold                                                                     | Mock                                                              |
| **Users**              | `/users`                      | ✅ List, create (super_admin only), update role/status                                     | Mock                                                              |
| **Settings**           | `/settings`                   | ✅ Platform settings (commission, tax, shipping, payout schedule, currencies, maintenance) | Mock                                                              |
| **Audit Logs**         | `/audit-logs`                 | ✅ Filtered, paginated                                                                     | Mock                                                              |
| **Exports**            | (button in settings/audit)    | ✅ CSV/PDF export trigger                                                                  | Mock                                                              |

**Admin Dashboard Backend Integration:** ~40% (vendor org review, product offer queue/review, checkout terms use backend; disputes, payouts, users, settings, audit logs remain mock)

---

## 9. Environment Configuration and Local Development

### 9.1 Required Setup

```bash
# 1. Node version (via nvm)
nvm use  # reads .nvmrc (v20.11.0+)

# 2. Install dependencies
npm install

# 3. Install Playwright browser (one-time)
npx playwright install chromium

# 4. Start all three apps in parallel
npm run dev
```

### 9.2 Application Ports (verified)

| App              | Port | URL                   |
| ---------------- | ---- | --------------------- |
| Marketplace      | 3000 | http://localhost:3000 |
| Vendor Dashboard | 3001 | http://localhost:3001 |
| Admin Dashboard  | 3002 | http://localhost:3002 |

### 9.3 Environment Variables (per app)

**Root `.env.example`:**

```bash
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
NEXT_PUBLIC_ENABLE_MOCKS=true
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_mitdrone_mock
```

**Marketplace `.env.local` (copy from `apps/marketplace-web/.env.example`):**

```bash
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
NEXT_PUBLIC_ENABLE_MOCKS=true
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_mitdrone_mock
NEXT_PUBLIC_PAYSTACK_ENABLED=false
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_VENDOR_URL=http://localhost:3001
```

**Vendor Dashboard `.env.local`:**

```bash
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
NEXT_PUBLIC_ENABLE_MOCKS=true
NEXT_PUBLIC_MARKETPLACE_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3001
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_mitdrone_mock
```

**Admin Dashboard `.env.local`:**

```bash
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
NEXT_PUBLIC_ENABLE_MOCKS=true
NEXT_PUBLIC_MARKETPLACE_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3002
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_mitdrone_mock
```

### 9.4 Demo Accounts (all use `Password123!`)

| Role           | Email                                  | App Access                 |
| -------------- | -------------------------------------- | -------------------------- |
| Customer       | `ibrahim@mitdrone.test`                | Marketplace                |
| Vendor Owner   | `vendor@mitdrone.test`                 | Vendor Dashboard           |
| Vendor Staff   | `staff@mitdrone.test`                  | Vendor Dashboard           |
| Pending Vendor | `owner@newwave-aviation.mitdrone.test` | Vendor Dashboard (limited) |
| Admin          | `admin@mitdrone.test`                  | Admin Dashboard            |
| Super Admin    | `superadmin@mitdrone.test`             | Admin Dashboard            |
| Support        | `support@mitdrone.test`                | Admin Dashboard            |

### 9.5 Useful Commands

```bash
# Development
npm run dev                    # All 3 apps (parallel)
npm run dev -- --filter=@mitdrone/marketplace-web   # Single app

# Quality
npm run typecheck             # TypeScript (all packages)
npm run lint                  # ESLint (fails on import-order warnings)
npm run test                  # Vitest unit/integration (182 tests)
npm run test:e2e              # Playwright E2E (builds + starts prod servers)

# Build
npm run build                 # Production build (all apps)
npm run build -- --filter=@mitdrone/marketplace-web

# Maintenance
npm run format                # Prettier write
npm run format:check          # Prettier check
npm run clean                 # Remove node_modules, .turbo, build outputs
npm run openapi:generate      # Regenerate docs/openapi.yaml from SDK types
```

### 9.6 Switching to Real Backend

```bash
# In each app's .env.local:
NEXT_PUBLIC_ENABLE_MOCKS=false
NEXT_PUBLIC_API_URL=https://api.mitdrone.example.com/api/v1  # real backend
# Configure real Stripe key if backend supports it
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_real_stripe_key
```

**Prerequisites (from `backend-handoff.md`):**

1. Backend implements `/api/v1` per `packages/types/src/routes.ts` + `packages/sdk/src/endpoints/backend.ts`
2. Backend issues `mitdrone_session` HTTP-only cookie
3. Backend documents `x-csrf-token` acquisition mechanism
4. Backend response schemas documented (currently all `{}`)
5. Staging authentication checklist completed (8 steps in `backend-handoff.md`)

---

## 10. Testing, Build and Code Quality Audit

### 10.1 Build Results (verified 2026-12-07)

| App                          | Build Status | Time                     | Output                                |
| ---------------------------- | ------------ | ------------------------ | ------------------------------------- |
| `@mitdrone/marketplace-web`  | ✅ Success   | 94s compile + static gen | 171 routes (mixed static/dynamic/SSG) |
| `@mitdrone/vendor-dashboard` | ✅ Success   | 12s compile + static gen | 19 routes                             |
| `@mitdrone/admin-dashboard`  | ✅ Success   | 11s compile + static gen | 15 routes                             |

**All packages compile without TypeScript errors.**

### 10.2 Type Check

```bash
npm run typecheck  # ✅ 11/11 packages pass (cached)
```

- Strict mode enabled (`strict: true`, `noUncheckedIndexedAccess`, etc.)
- Path aliases configured in `tsconfig.base.json`
- No `any` types in shared packages (enforced by `noUnusedLocals/Parameters`)

### 10.3 Lint

```bash
npm run lint  # ⚠️ Fails on `--max-warnings=0` due to import-order warnings
```

- **Failure reason:** Import order warnings in all 3 apps (e.g., `@/components/layout/brand` before `react` type import)
- **Impact:** Non-functional; code quality only
- **Fix:** Run `npm run format` or manually reorder imports per ESLint `import/order` rules

### 10.4 Test Results (182 tests passing)

| Package                      | Test Files | Tests | Coverage Areas                                                                 |
| ---------------------------- | ---------- | ----- | ------------------------------------------------------------------------------ |
| `@mitdrone/utils`            | 1          | 9     | Validators, formatters, slugify, CSV, PDF, JWT                                 |
| `@mitdrone/mocks`            | 1          | 16    | Handlers, DB, tokens, HTTP utilities                                           |
| `@mitdrone/data`             | 1          | 6     | Seed data, faker                                                               |
| `@mitdrone/ui`               | 1          | 6     | Button, DataTable, components                                                  |
| `@mitdrone/auth`             | 1          | 6     | AuthController, guards, provider                                               |
| `@mitdrone/sdk`              | 3          | 79    | Idempotency, backend endpoints, hooks (optimistic)                             |
| `@mitdrone/marketplace-web`  | 2          | 19    | ProductCard, MockCardForm, CartView, app logic                                 |
| `@mitdrone/vendor-dashboard` | 2          | 11    | Orders, inventory, product form, settings permissions, journeys                |
| `@mitdrone/admin-dashboard`  | 1          | 19    | Vendors, products, refunds, disputes, payouts, users, settings, audit, exports |

**Test Stack:** Vitest (jsdom) + React Testing Library + MSW
**E2E:** Playwright (Chromium) — runs against production builds

### 10.5 Test Coverage Gaps

| Area                       | Coverage | Notes                                                          |
| -------------------------- | -------- | -------------------------------------------------------------- |
| Marketplace checkout flow  | Partial  | MockCardForm, CartView tested; full Stripe/Paystack not        |
| Vendor product create/edit | Partial  | Form validation tested; backend submission blocked             |
| Admin dispute resolution   | Good     | 3 dispute tests cover assign/message/resolve                   |
| Auth session restore       | Good     | 6 auth tests cover login, logout, role guards                  |
| Backend SDK hooks          | Good     | 79 tests cover optimistic updates, idempotency, error handling |
| Rental listings            | None     | Marked "coming soon"                                           |
| Live sessions              | None     | Placeholder only                                               |

---

## 11. Deployment and Production Configuration

### 11.1 Hosting

- **Platform:** Vercel (3 separate projects)
- **Marketplace:** `mitdrone.vercel.app` (or custom domain)
- **Vendor Dashboard:** Subdomain or path-based
- **Admin Dashboard:** Subdomain or path-based (restricted access)

### 11.2 Vercel Configuration (inferred from `turbo.json` and `package.json`)

```json
// Build env vars required (from turbo.json):
NEXT_PUBLIC_API_URL
NEXT_PUBLIC_ENABLE_MOCKS
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
NEXTAUTH_SECRET  // Not used by current auth; reserved
```

### 11.3 Production Environment Variables (by name only)

| Variable                             | Purpose                       | Required            |
| ------------------------------------ | ----------------------------- | ------------------- |
| `NEXT_PUBLIC_API_URL`                | Backend `/api/v1` base URL    | Yes                 |
| `NEXT_PUBLIC_ENABLE_MOCKS`           | `false` in production         | Yes                 |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Real Stripe test/live key     | If payments enabled |
| `NEXT_PUBLIC_PAYSTACK_ENABLED`       | `true`/`false`                | Marketplace only    |
| `NEXT_PUBLIC_APP_URL`                | Canonical app URL (OG, links) | Yes                 |
| `NEXT_PUBLIC_VENDOR_URL`             | Cross-app link (marketplace)  | Marketplace only    |
| `NEXT_PUBLIC_MARKETPLACE_URL`        | Cross-app link (dashboards)   | Vendor/Admin only   |
| `NEXTAUTH_SECRET`                    | Reserved for future auth      | No                  |

### 11.4 Deployment Workflow

1. Push to `main` branch
2. Vercel detects changes per project (monorepo with `turbo.json` pipeline)
3. Runs `npm run build` (includes `prebuild` asset preparation)
4. Deploys Next.js output (`.next/`) to edge network
5. Environment variables configured in Vercel dashboard per project

### 11.5 CI/CD (Current)

- **Pre-commit:** Husky + lint-staged (Prettier + ESLint --fix)
- **No GitHub Actions / GitLab CI** visible in repo
- **Manual verification** via `npm run typecheck`, `npm run test`, `npm run build` before deploy

---

## 12. Known Issues, Technical Debt and Blockers

### 12.1 Critical Issues (Block Production)

| #      | Issue                                   | Affected         | File Paths                                                                               | Impact                                               | Resolution                                                                 |
| ------ | --------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------- |
| **C1** | **No backend implementation**           | All              | —                                                                                        | Cannot disable mocks                                 | Backend team must implement `/api/v1` per `backend.ts` SDK                 |
| **C2** | **CSRF token acquisition undocumented** | All mutations    | `packages/sdk/src/client.ts:114-124`                                                     | Authenticated mutations fail closed                  | Backend must document token source (header? cookie? endpoint?)             |
| **C3** | **Vendor product creation blocked**     | Vendor Dashboard | `packages/sdk/src/endpoints/backend.ts:209-213`, `packages/types/src/backend.ts:208-218` | Vendors cannot create offers (need `productId`)      | Backend must add vendor product-create endpoint or change `CreateOfferDto` |
| **C4** | **Checkout flow divergence**            | Marketplace      | `packages/sdk/src/endpoints/public.ts:121-127` vs `backend.ts:324-366`                   | Cart-driven vs reservation-driven                    | Align frontend to backend reservation model or vice versa                  |
| **C5** | **All backend response bodies `{}`**    | All              | `https://mitdrone.vercel.app/docs/openapi.json`                                          | Cannot type responses; defensive normalizers fragile | Backend must document response schemas                                     |

### 12.2 High-Priority Issues

| #      | Issue                                   | Affected             | File Paths                                                                       | Impact                                                  | Resolution                                                 |
| ------ | --------------------------------------- | -------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------- |
| **H1** | **No Next.js middleware for auth**      | All                  | —                                                                                | Protected HTML served to anonymous users                | Add middleware reading `mitdrone_session` cookie           |
| **H2** | **Mock JWT secret in codebase**         | Auth                 | `packages/auth/src/mock-jwt.ts`                                                  | Secret leakage risk if bundled                          | Ensure `mockMode: false` in production; exclude from build |
| **H3** | **CSRF discrepancies (8 endpoints)**    | Admin, Vendor        | `packages/sdk/src/endpoints/backend.ts` lines 165-168, 219-228, 299-313, 418-425 | May fail with `csrf_token_unavailable`                  | Backend confirm CSRF requirements per endpoint             |
| **H4** | **Idempotency header case discrepancy** | Reservations, Orders | `packages/types/src/backend.ts:418`                                              | Spec lists both `idempotency-key` and `Idempotency-Key` | Backend confirm canonical header                           |
| **H5** | **No rate limiting / abuse protection** | All                  | —                                                                                | DoS, credential stuffing                                | Backend responsibility                                     |

### 12.3 Medium-Priority Issues

| #      | Issue                                   | Affected         | File Paths                                                   | Impact                                 | Resolution                                     |
| ------ | --------------------------------------- | ---------------- | ------------------------------------------------------------ | -------------------------------------- | ---------------------------------------------- |
| **M1** | **Lint fails on import-order warnings** | All apps         | Various `*.tsx`                                              | CI gate blocks on non-functional issue | Fix import order or adjust ESLint config       |
| **M2** | **Rental listings UI incomplete**       | Vendor Dashboard | `apps/vendor-dashboard/src/app/(dashboard)/rentals/page.tsx` | "Coming soon" placeholder              | Implement when backend rental offer flow ready |
| **M3** | **Live sessions placeholder**           | Marketplace      | `apps/marketplace-web/src/app/live/[id]/page.tsx`            | No real streaming/chat                 | Integrate streaming provider                   |
| **M4** | **Compliance content placeholder**      | Marketplace      | `apps/marketplace-web/src/app/compliance/[slug]/page.tsx`    | Legal risk if published                | Mitdrone compliance review required            |
| **M5** | **Demo metrics/seeded data in UI**      | All              | `packages/data/src/`, `packages/mocks/src/db.ts`             | Misleading in production               | Replace with real data before launch           |

### 12.4 Low-Priority Improvements

| #      | Issue                               | Affected   | File Paths                     | Recommendation                                           |
| ------ | ----------------------------------- | ---------- | ------------------------------ | -------------------------------------------------------- |
| **L1** | **E2E tests flaky on localStorage** | All        | `scripts/run-e2e.mjs`          | Add `--localstorage-file` to Node or mock in test setup  |
| **L2** | **Bundle size optimization**        | All        | `next.config.js` (not present) | Add `optimizePackageImports` for Radix, Lucide, Recharts |
| **L3** | **Storybook / component docs**      | UI package | —                              | Add for `@mitdrone/ui` component library                 |
| **L4** | **OpenAPI spec version drift**      | SDK/Docs   | `scripts/generate-openapi.mjs` | Add CI check to regenerate and diff                      |

### 12.5 Backend Dependencies (Frontend Blocked)

| Frontend Need           | Backend Requirement                                                                   | Status                                   |
| ----------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------- |
| Vendor product creation | `POST /organizations/{orgId}/products` or `CreateOfferDto` without `productId`        | ❌ Missing                               |
| Cart-driven checkout    | Backend adopts `/cart/quote`, `/checkout/confirm` OR frontend adopts reservation flow | ❌ Divergent                             |
| Admin vendor management | `/admin/vendors/*` endpoints matching frontend routes                                 | ❌ Backend uses `/admin/organizations/*` |
| Real payment processing | Stripe intent lifecycle + Paystack webhook reconciliation                             | ❌ Mock only                             |
| Session/CSRF docs       | Document `x-csrf-token` source, `/auth/session` response shape                        | ❌ Undocumented                          |

### 12.6 Frontend Implementation Gaps

| Gap                                                         | Location                                                        | Status                |
| ----------------------------------------------------------- | --------------------------------------------------------------- | --------------------- |
| Organizations API (list, detail, applications, memberships) | `packages/sdk/src/endpoints/backend.ts` has endpoints but no UI | SDK ready, UI missing |
| Catalog availability check                                  | `backend.catalog.availability`                                  | Hook exists, no UI    |
| Asset calendar                                              | `backend.inventory.assetCalendar`                               | Hook exists, no UI    |
| Admin user/role management                                  | `backend` spec has no user management                           | Mock-only             |
| Admin disputes/payouts/audit/settings                       | `backend` spec has no equivalents                               | Mock-only             |

### 12.7 Security Concerns

| Concern                                  | Severity | Mitigation                                                                    |
| ---------------------------------------- | -------- | ----------------------------------------------------------------------------- |
| Mock JWT secret in source                | High     | Never deploy with `mockMode=true`; ensure production builds exclude mock code |
| No server-side auth enforcement          | High     | Add Next.js middleware; backend must authorize every request                  |
| CSRF fail-closed without backend support | Medium   | Backend must document token mechanism before enabling mutations               |
| Demo credentials in repo                 | Low      | `.env.example` only; no real secrets committed                                |

### 12.8 Documentation Gaps

| Gap                           | Location                                        | Needed                                     |
| ----------------------------- | ----------------------------------------------- | ------------------------------------------ |
| Backend response schemas      | `https://mitdrone.vercel.app/docs/openapi.json` | All 57 operations                          |
| CSRF token lifecycle          | Backend docs                                    | Acquisition, rotation, validation          |
| Organization ↔ Vendor mapping | Backend docs                                    | How `vendorId` relates to `organizationId` |
| Payment webhook contracts     | Backend docs                                    | Paystack/Stripe event payloads             |
| Deployment runbooks           | —                                               | Staging/production deploy steps            |

---

## 13. Outstanding Implementation Work

### 13.1 To Enable Production Backend Integration

| Priority | Work Item                                                                | Owner         | Effort |
| -------- | ------------------------------------------------------------------------ | ------------- | ------ |
| **P0**   | Backend implements `/api/v1` per `packages/sdk/src/endpoints/backend.ts` | Backend Team  | Large  |
| **P0**   | Backend documents `x-csrf-token` acquisition                             | Backend Team  | Small  |
| **P0**   | Backend documents all response schemas (57 operations)                   | Backend Team  | Medium |
| **P0**   | Add vendor product-create endpoint or modify `CreateOfferDto`            | Backend Team  | Medium |
| **P0**   | Align checkout flow (reservation vs cart)                                | Joint         | Large  |
| **P1**   | Add Next.js middleware for session validation                            | Frontend Team | Small  |
| **P1**   | Replace mock JWT secret handling for production builds                   | Frontend Team | Small  |
| **P1**   | Implement organization/application UI (vendor registration)              | Frontend Team | Medium |
| **P2**   | Add rental listing create/edit in vendor dashboard                       | Frontend Team | Medium |
| **P2**   | Replace live session placeholder with streaming integration              | Frontend Team | Large  |
| **P2**   | Compliance content review and replacement                                | Product/Legal | Medium |

### 13.2 Frontend-Only Enhancements (No Backend Dependency)

| Work Item                                         | Area        | Effort |
| ------------------------------------------------- | ----------- | ------ |
| Fix lint import-order warnings                    | All apps    | Small  |
| Add component Storybook for `@mitdrone/ui`        | UI Package  | Medium |
| Expand E2E coverage (checkout, vendor onboarding) | All apps    | Medium |
| Add bundle analysis to CI                         | All apps    | Small  |
| Document `@mitdrone/sdk` hook usage patterns      | SDK Package | Small  |

---

## 14. Recommended Next Steps

### Immediate (Week 1-2)

1. **Backend team:** Document `x-csrf-token` acquisition mechanism and `/auth/session` response shape
2. **Backend team:** Add `POST /organizations/{orgId}/products` endpoint or remove `productId` requirement from `CreateOfferDto`
3. **Frontend team:** Add Next.js middleware reading `mitdrone_session` cookie for route protection
4. **Frontend team:** Fix lint import-order warnings (`npm run format` may resolve)

### Short-term (Month 1)

5. **Joint:** Align checkout flow — decide on reservation-driven (backend) vs cart-driven (frontend)
6. **Backend team:** Document response schemas for all 57 operations
7. **Frontend team:** Build organization/application UI for vendor registration (uses existing `backend.organizations` SDK)
8. **Frontend team:** Verify production build with `mockMode: false` against staging backend

### Medium-term (Month 2-3)

9. **Backend team:** Implement full `/api/v1` per `backend.ts` SDK
10. **Frontend team:** Migrate vendor product create/edit to backend-native SDK (once `productId` gap resolved)
11. **Frontend team:** Implement rental listing management in vendor dashboard
12. **Product/Legal:** Complete compliance content review

### Ongoing

- Run `npm run typecheck`, `npm run test`, `npm run build` before every deploy
- Regenerate `docs/openapi.yaml` after SDK changes (`npm run openapi:generate`)
- Update `API-INTEGRATION-TRACKER.md` as backend endpoints are implemented

---

## 15. Technical References and Important File Paths

### 15.1 Core Architecture Files

| File                                     | Purpose                                                   |
| ---------------------------------------- | --------------------------------------------------------- |
| `packages/types/src/routes.ts`           | **Single source of truth** for all API route patterns     |
| `packages/types/src/backend-routes.ts`   | Backend-native routes from live OpenAPI spec              |
| `packages/types/src/backend.ts`          | Backend DTOs (Zod) from live OpenAPI spec                 |
| `packages/sdk/src/client.ts`             | `ApiClient` — HTTP client with auth, CSRF, error handling |
| `packages/sdk/src/endpoints/backend.ts`  | Backend-native SDK endpoints (57 operations)              |
| `packages/sdk/src/hooks/backend.ts`      | TanStack Query hooks for all backend endpoints            |
| `packages/auth/src/controller.ts`        | `AuthController` — session, login, logout, CSRF, roles    |
| `packages/mocks/src/handlers/backend.ts` | MSW handlers for backend-native endpoints                 |
| `packages/mocks/src/db.ts`               | In-memory seed database                                   |

### 15.2 Application Entry Points

| App         | Layout                                     | Providers                                     | Mock Init                                 |
| ----------- | ------------------------------------------ | --------------------------------------------- | ----------------------------------------- |
| Marketplace | `apps/marketplace-web/src/app/layout.tsx`  | `apps/marketplace-web/src/app/providers.tsx`  | `apps/marketplace-web/src/mocks/init.ts`  |
| Vendor      | `apps/vendor-dashboard/src/app/layout.tsx` | `apps/vendor-dashboard/src/app/providers.tsx` | `apps/vendor-dashboard/src/mocks/init.ts` |
| Admin       | `apps/admin-dashboard/src/app/layout.tsx`  | `apps/admin-dashboard/src/app/providers.tsx`  | `apps/admin-dashboard/src/mocks/init.ts`  |

### 15.3 Environment Configuration

| File                                 | Purpose                                     |
| ------------------------------------ | ------------------------------------------- |
| `.env.example`                       | Root template                               |
| `apps/marketplace-web/.env.example`  | Marketplace env template                    |
| `apps/vendor-dashboard/.env.example` | Vendor Dashboard env template               |
| `apps/admin-dashboard/.env.example`  | Admin Dashboard env template                |
| `apps/*/src/lib/env.ts`              | Type-safe validation (`@t3-oss/env-nextjs`) |

### 15.4 Documentation Files

| File                                 | Purpose                                            |
| ------------------------------------ | -------------------------------------------------- |
| `docs/API-INTEGRATION-TRACKER.md`    | Operation-by-operation integration status (57 ops) |
| `docs/backend-integration-matrix.md` | Detailed backend vs frontend SDK mapping           |
| `docs/backend-handoff.md`            | Steps to replace mocks with real backend           |
| `docs/api-contract.md`               | Frontend API contract inventory                    |
| `docs/BACKEND-REVIEW-NOTES.md`       | Backend review notes (if any)                      |
| `docs/openapi.yaml`                  | Generated from SDK types (not from backend)        |

### 15.5 Verification Commands

```bash
# Full quality gate
npm run typecheck && npm run test && npm run build

# Single app
npm run build -- --filter=@mitdrone/marketplace-web
npm run test -- --filter=@mitdrone/vendor-dashboard

# Regenerate OpenAPI from SDK
npm run openapi:generate

# E2E (requires free ports 3000-3002 or MITDRONE_E2E_PORT_BASE)
npm run test:e2e
```

---

## 16. Handover Assessment

### 16.1 Repository Understanding: **COMPLETE**

The audit has systematically verified:

- ✅ All 3 applications and 8 shared packages
- ✅ Complete dependency graph and build pipeline
- ✅ Authentication/authorization implementation (mock)
- ✅ SDK endpoint inventory (57 backend-native + frontend contract)
- ✅ MSW mock handlers and seed data
- ✅ Test coverage (182 tests passing)
- ✅ Build, type-check, lint status
- ✅ Deployment configuration
- ✅ All documented gaps vs live backend specification

### 16.2 Readiness for Phase 2: Technical Handover Documentation

**Verdict: YES — Sufficiently understood**

The repository is **well-structured, typed, and tested**. The codebase is honest about being a **mocked frontend demo** with clear documentation of what is missing for production. The primary blockers are **backend-dependent** (contract gaps, undocumented CSRF, missing endpoints), not frontend implementation gaps.

### 16.3 Areas Requiring Backend Team / Project Management Input

| Area                              | Question for Backend/PM                                                                                    |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **CSRF Token**                    | How does a browser obtain `x-csrf-token`? (Header on login? Separate endpoint? Double-submit cookie?)      |
| **Response Schemas**              | When will the 57 operation response bodies be documented?                                                  |
| **Vendor Product Creation**       | Will you add `POST /organizations/{orgId}/products` or change `CreateOfferDto` to not require `productId`? |
| **Checkout Model**                | Should frontend adopt reservation-driven flow, or will backend add cart-driven endpoints?                  |
| **Organization ↔ Vendor Mapping** | How does `vendorId` (frontend) map to `organizationId` (backend)?                                          |
| **Payment Webhooks**              | What are the exact Paystack/Stripe webhook payloads and reconciliation logic?                              |
| **Staging Timeline**              | When will a staging backend be available for integration testing?                                          |

---

**Report Location:** `docs/MITDRONE-HANDOVER-AUDIT.md`  
**Generated:** 2026-12-07  
**Next Review:** After backend team provides CSRF documentation and response schemas
