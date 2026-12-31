# MITDrone Backend Integration Matrix

The local dashboard implementation adds seller settings, verification status,
overview, balance, recent orders, inventory, review notifications and staff
overview queues. Seller verification uses the organization application and
private files API. Apply the dashboard database migration before use.

The deployed API snapshot below predates these local changes. Verified
2026-12-20 against the live spec and live probes (see “Verified live shapes”).

- Backend docs: <https://mitdrone.vercel.app/docs>
- OpenAPI JSON: <https://mitdrone.vercel.app/docs/openapi.json> (71 paths, 80 operations, version `0.1.0`)
- Base path: `/api/v1` for all backend paths except health (`/health/*`, outside `/api/v1`)
- Security scheme: `mitdrone_session` HTTP-only cookie (`session` apiKey). The spec lists
  `x-csrf-token` as an optional header on inventory/reservation/order/checkout-terms
  operations and required only on `POST /auth/logout`.

## How the frontend integrates

| Layer          | Location                                | Role                                                                                                                                                         |
| -------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Backend routes | `packages/types/src/backend-routes.ts`  | Every live path (69/69 operations routed)                                                                                                                    |
| Backend DTOs   | `packages/types/src/backend.ts`         | Zod schemas mirrored from the spec request schemas                                                                                                           |
| Backend SDK    | `packages/sdk/src/endpoints/backend.ts` | Backend-native endpoints (`api.backend.*`)                                                                                                                   |
| Composite SDK  | `packages/sdk/src/endpoints/public.ts`  | Frontend view models (`Product`, `Vendor`, cart quote/confirm) composed from backend calls via `packages/sdk/src/transform.ts`                               |
| Hooks          | `packages/sdk/src/hooks/backend.ts`     | 54 `useBackend*` hooks covering all backend operations except auth (via `@mitdrone/auth`) and the server-to-server Paystack webhook                          |
| Mocks          | `packages/mocks/src/handlers/`          | MSW parity for every backend operation, incl. order payment initialize/verify/get                                                                            |
| Client         | `packages/sdk/src/client.ts`            | Cookie credentials, CSRF attach-if-available (getter → readable cookie → omit), `Idempotency-Key` on reservation/order creation, live error-envelope parsing |

## Endpoint coverage (all 69 live operations)

| Domain                 | Operations                                                                                                                                                                                                                                                                                         | Frontend                                         | Notes                                                                                                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth (11)              | `GET /auth/registration-terms`, `POST /auth/register`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/login`, `GET /auth/session`, `POST /auth/logout`, `POST /auth/logout-all`, `POST /auth/change-password` | `@mitdrone/auth` + `api.auth`/`api.backend.auth` | `verify-email` body is `{email, code}` (6-digit). Login/session `csrfToken` captured defensively when present                                                          |
| Organizations (8)      | `POST /organizations/applications`, `POST /organizations/service-provider-applications`, `GET /organizations`, `GET /organizations/{id}`, `PATCH …/application`, `PATCH …/service-provider-application`, `POST …/memberships`, `DELETE …/memberships/{userId}`                                     | `api.backend.organizations` + hooks              | List/detail require a session (401 unauthenticated)                                                                                                                    |
| Org review — staff (3) | `GET /admin/organizations` (`page/limit/status/kind`), `POST /admin/organizations/{id}/review`, `POST …/suspend`                                                                                                                                                                                   | `api.backend.orgReview`                          | Used by admin-dashboard                                                                                                                                                |
| Catalog public (8)     | `GET /catalog/vendors`, `GET /catalog/vendors/{slug}`, `GET /catalog/categories`, `GET /catalog/offers` (`mode/page/limit`), `GET /catalog/products` (`page/limit`), `GET /catalog/offers/{offerId}/availability`, `GET /catalog/offers/{id}/images`, `GET /catalog/products/{id}/images`          | `api.backend.catalog` + composite `catalog.*`    | No offer-detail endpoint; detail is composed by searching the offers list. `GET /catalog/categories` is canonical; `/api/v1/categories` does not exist.                |
| Vendor offers (5)      | `GET/POST /organizations/{organizationId}/offers`, `PATCH …/offers/{id}`, `POST …/submit`, `POST …/archive`                                                                                                                                                                                        | `api.backend.vendorOffers`                       | Create/update require an existing staff `productId`; vendor UI has create/edit-offers dialog with catalog-products picker                                              |
| Staff catalog (5)      | `POST /admin/products`, `GET /admin/offers`, `POST /admin/offers/{id}/review`, `GET/PUT /staff/offers/{offerId}/checkout-terms`                                                                                                                                                                    | `api.backend.staffCatalog`                       | `POST /admin/products` accepts `{name}` only                                                                                                                           |
| Inventory (11)         | stock `POST/GET`, `POST …/stock/adjustments`, rental-terms `PUT/GET`, assets `POST/GET/PATCH`, blocks `POST/DELETE`, `GET …/assets/{id}/calendar` (`startsAt`/`endsAt` required)                                                                                                                   | `api.backend.inventory`                          | Spec lists optional `x-csrf-token`; client attaches when available                                                                                                     |
| Reservations (5)       | `POST /reservations`, `GET /reservations`, `GET /reservations/{id}`, `POST …/release`, `GET …/checkout`                                                                                                                                                                                            | `api.backend.reservations` + composite checkout  | Create requires `Idempotency-Key`; spec lists both header casings (case-insensitive)                                                                                   |
| Orders & payments (9)  | `POST /orders`, `GET /orders`, `GET /orders/{id}`, `POST …/cancel`, `POST …/payment`, `GET …/payment`, `POST …/payment/verify`, `POST /paystack/webhook`, `GET /staff/payments/reviews`                                                                                                            | `api.backend.orders/payments`                    | Webhook is server-to-server (no client hook by design). `useBackendStaffPaymentReviews` has no admin screen yet; payment completion is wired in `payment-complete.tsx` |
| Files / R2 (5)         | `POST /files/uploads`, `POST /files/{id}/complete`, `GET /files` (`purpose`+`resourceId` required), `GET /files/{id}/download`, `DELETE /files/{id}`                                                                                                                                               | `api.backend.files` + `useBackendUploadFile`     | Presigned PUT to `upload.url` with `upload.headers`, `credentials: "omit"`, then complete                                                                              |

## Verified live shapes (probed 2026-12-11, unauthenticated)

- `GET /health/live` → 200 `{"status":"ok","service":"mitdrone-backend"}`
- `GET /health/ready` → 200 `{"status":"ok","checks":{"database":"up"}}`
- `GET /auth/registration-terms` → 200 `{"buyer":"v1","vendor":"v1","serviceProvider":"v1"}` (public, despite the spec listing session security)
- `GET /catalog/offers?page=1&limit=2` → 200 `{data:[], pagination:{page,limit,hasMore}}` — no published offers yet
- `GET /catalog/products?page=1&limit=2` → 200 `[]` — bare array, no pagination wrapper (frontend handles array/`{products}`/`{data}`)
- `GET /organizations`, `GET /auth/session` → 401 `{error:{code:"UNAUTHORIZED",message},requestId,path,timestamp}` — client error parser handles this envelope
- Non-UUID ids on catalog images/availability → 400 validation error (path params are UUIDs)

## DTO alignment fixes applied 2026-12-11

- `VerifyEmailDto`: `{token(43), password}` → spec `{email, code}` with `^[0-9]{6}$` (UI/public SDK/mocks already sent `{email, code}`)
- `ApplicationDto.businessRegistrationDetails`, `ServiceProviderApplicationDto.certificationsOrLicences`: required → optional (spec `required` lists exclude them)
- `RegisterDto` passwords and `ChangePasswordDto.newPassword`: minimum length aligned to spec (8)
- `CheckoutTermsDto.expectedVersion`: required → optional (excluded from spec `required` list)
- CSRF: client attaches `x-csrf-token` when a token is available (auth-controller capture from login/session, configured getter, or readable cookie) and otherwise sends without it — previously it failed closed locally on every authenticated mutation. Spec-listed optional-CSRF GETs (stock, rental-terms, assets, calendar, reservations, orders, checkout-terms) now also attach when available
- Mocks: added `POST/GET /orders/{id}/payment` + `POST /orders/{id}/payment/verify` handlers

## Remaining mismatches (cannot be fixed frontend-only)

1. **Domain model.** Frontend `Product`/`Vendor`/multi-item cart vs backend catalog product + offer + organization + single-offer reservation. Transforms in `packages/sdk/src/transform.ts` bridge lossily (offer id = product id, rating/reviews 0, `categoryIds` empty; organization → vendor; multi-item quote aggregates reservations but confirm orders only the first reservation — other holds expire).
2. **No backend equivalent (mock-only/empty states):** manufacturers, search, product reviews, services/requests/quotes, CMS pages, live sessions/messages, profile update, addresses, notifications, referrals; the whole `seller.*` namespace (vendor orders/transitions, full product CRUD, inventory list, organization settings, payouts/balance/ledger/KYC/analytics — see header of `packages/sdk/src/endpoints/seller.ts`); admin disputes/refund operations/users/settings/audit logs.
3. **Offer creation requires a pre-existing staff product** (`CreateProductDto` is `{name}` only); vendors cannot create catalog products.
4. **No public offer detail:** there is no `GET /catalog/offers/{idOrSlug}`; the frontend searches the offers list. Public vendor directory and categories are live at `/catalog/vendors`, `/catalog/vendors/{slug}` and `/catalog/categories`.
5. **Checkout contract gaps:** `CreateOrderDto` has no `shippingAddress`; order status enum undocumented; coupon codes unsupported on holds; reservation/checkout-quote totals undocumented.
6. **Undocumented responses:** every non-health response body is `{}` in the spec. Frontend extracts fields defensively (image URLs, upload session, payment status). Payment initialize/verify field names (`authorizationUrl`, `amountMinor`, status values) are unverified against a real order.
7. **Pagination:** backend returns `page/limit/hasMore` (and a bare array for products); frontend `total/totalPages` is approximated by `transformBackendPagination`.
8. **Spec quirks:** `currency`/`initialOnHand`/`quantity` are typed `object` with scalar constraints (frontend sends scalars per pattern/defaults); duplicate `idempotency-key`/`Idempotency-Key` header casings; `/health/ready` documents only 503.
9. **Roles:** backend membership roles (`CATALOG/FULFILMENT/COORDINATOR/FINANCE`) have no documented mapping to frontend vendor roles.

Open backend asks are tracked in `docs/backend-requests-2026-12-10.md`.

## Environments

- Mocks (default dev): `NEXT_PUBLIC_ENABLE_MOCKS` unset/`true` — MSW handlers serve all flows.
- Live backend: `NEXT_PUBLIC_API_URL=https://mitdrone.vercel.app/api/v1`, `NEXT_PUBLIC_ENABLE_MOCKS=false` (set these in Vercel; stale `NEXT_PUBLIC_CLOUDINARY_*` vars should be removed).
