# Backend requests — open items (updated 2026-12-11)

Frontend status: all 80 live operations are routed and hooked (see
`docs/backend-integration-matrix.md`, verified against
<https://mitdrone.vercel.app/docs/openapi.json>). Mocks-on builds pass for all
three apps; the live marketplace build completes with empty states for the
missing domains below. Items marked **[frontend-fixed]** were aligned on the
frontend 2026-12-11 and no longer block local behaviour, but still need
backend documentation/confirmation.

## P0 — blocks full live checkout, uploads, and catalog completeness

1. **CSRF issuance [frontend-fixed behaviour].** Document how the browser
   obtains `x-csrf-token` (`GET /auth/csrf-token`, a readable cookie, or
   `csrfToken` on login/session responses). The SDK now attaches the header
   whenever a token is available (login/session capture, configured getter,
   or readable cookie) and otherwise sends without it — so operations work
   iff the backend accepts tokenless requests. Please confirm whether the
   backend validates `x-csrf-token`, and on which operations.
2. **Public vendor directory.** Public, approved-only `GET /organizations`,
   `GET /organizations/{slug}`, and `GET /catalog/offers?organizationId={id}`,
   returning slug, name, business type, status, description, logo/banner,
   contacts, location, verified flag, rating/reviews, product counts, and
   created date. Bank details and commission must stay non-public. (Today
   `GET /organizations` returns 401 unauthenticated.)
3. **Offer detail and published data.** `GET /catalog/offers/{idOrSlug}`
   returning the complete offer (slug, titles/descriptions, kind, condition,
   organization, manufacturer/category IDs, images, price, currency,
   compare-at price, rental terms, variants, SKU, quantity, specs, tags,
   rating/reviews, sales, featured/deal flags, deal end, statuses,
   timestamps, embedded vendor). Seed and publish offers — live
   `GET /catalog/offers` currently returns `data: []`.
4. **Checkout completeness.** Coupon-code support on holds/quotes
   (`discountMinor`/`couponCode`, or confirm unsupported); `shippingAddress`
   on order create/responses; documented order status enum usable by the
   frontend (`pending/paid/processing/shipped/delivered/completed/cancelled/refunded`);
   reservation/checkout-quote contract (`totalMinor`, currency,
   subtotal/shipping/tax/discount, checkout-terms version) documented.
5. **Response schemas.** All non-health responses are `{}` in the spec.
   Document at minimum: session/login (incl. any `csrfToken`), organizations,
   offers, products (note: live `GET /catalog/products` returns a bare array
   while offers return `{data, pagination}` — please make consistent),
   orders, reservations, checkout quote, payment initialize/verify
   (`authorizationUrl`, `amountMinor`, status values), staff payment reviews,
   and file upload/complete/download bodies. Consistent `total`/`totalPages`
   pagination (or confirm `hasMore` is canonical) and a single canonical
   `Idempotency-Key` casing.

## P1 — missing domains (frontend is mock-only)

Manufacturers, search, product reviews, services/service
categories/service requests/quotes, CMS content pages, live sessions and
messages (or confirm removed), profile update, addresses, notifications,
referrals. Public categories and the public vendor directory are live at
`/catalog/categories` and `/catalog/vendors[/{slug}]`.

## P2 — vendor/admin operations with no backend equivalent

Vendor order list/detail/status transitions, vendor product CRUD with full
form fields (today offers only reference a staff-created `productId`;
`POST /admin/products` accepts `{name}` only), vendor inventory list,
organization settings update, payouts/balance/ledger/KYC/analytics; admin
dashboard breadth beyond org/offer review (disputes, refund operations,
payout processing, users, settings, audit logs, exports).

## P3 — spec hygiene

- `currency`, `initialOnHand`, `quantity` typed `object` with scalar
  constraints — please type as string/integer.
- `/health/ready` documents only the 503 response.
- `GET /auth/registration-terms` lists session security but is public live
  (verified 2026-12-11) — spec should match.
- Duplicate `idempotency-key` and `Idempotency-Key` header parameters on
  `POST /reservations` and `POST /orders` — keep one canonical casing.

## Frontend notes for the backend team (no action needed)

- R2 uploads follow the provided flow (`POST /files/uploads` → PUT presigned
  URL with returned headers and `credentials: "omit"` → `POST /files/{id}/complete`);
  purpose mapping `PRODUCT_IMAGE`→product, `OFFER_IMAGE`→offer,
  `ORGANIZATION_DOCUMENT`→organization. Remaining ask is documenting the
  response bodies (item 5).
- `VerifyEmailDto` is `{email, code}` (6-digit) — frontend aligned
  2026-12-11.
