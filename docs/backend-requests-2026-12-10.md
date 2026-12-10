# Backend requests — open items (2026-12-10)

Frontend status today: mocks-on builds pass for all three apps, and the live marketplace build
(`NEXT_PUBLIC_ENABLE_MOCKS=false` against `https://mitdrone.vercel.app/api/v1`) completes with empty
states for the missing domains below. Live checkout and file uploads remain blocked on the P0 items.
Endpoint-by-endpoint detail lives in `docs/backend-integration-matrix.md`.

## P0 — blocks live checkout and uploads

1. **CSRF issuance.** Document how the browser obtains `x-csrf-token` (e.g. `GET /auth/csrf-token`, a
   readable cookie, or a `csrfToken` field on the login/session responses). The SDK is fail-closed
   (`csrf_token_unavailable`) until then, so no authenticated mutation can run live.
2. **Public vendor directory.** Public, approved-only `GET /organizations`,
   `GET /organizations/{slug}`, and `GET /catalog/offers?organizationId={id}`, returning slug, name,
   business type, status, description, logo/banner, contacts, location, verified flag, rating/reviews,
   product counts, and created date. Bank details and commission must stay non-public.
3. **Offer detail and published data.** `GET /catalog/offers/{idOrSlug}` returning the complete offer
   (slug, titles/descriptions, kind, condition, organization, manufacturer/category IDs, images, price,
   currency, compare-at price, rental terms, variants, SKU, quantity, specs, tags, rating/reviews,
   sales, featured/deal flags, deal end, statuses, timestamps, embedded vendor). Seed and publish offers —
   the live offers list currently returns 0 items.
4. **Coupons.** Optional `couponCode` on the hold DTO, returning `discountMinor`/`couponCode`, or confirm
   coupons are unsupported.
5. **Orders.** Add `shippingAddress` to `CreateOrderDto` and order responses, and document the order
   status enum (the frontend expects lowercase `pending`, `paid`, `processing`, `shipped`, `delivered`,
   `completed`, `cancelled`, `refunded`). Document the reservation/checkout-quote bodies (`totalMinor`,
   currency, subtotal/shipping/tax/discount split, checkout terms version).
6. **Pagination and headers.** Return `total`/`totalPages` consistently on list endpoints (the live
   offers shape only has `page`/`limit`/`hasMore`), and confirm the canonical `Idempotency-Key` casing.
7. **R2 file uploads — confirm undocumented response fields.** The frontend implements the presigned flow
   defensively (`POST /files/uploads` → PUT bytes to object storage → `POST /files/{id}/complete`) and
   needs confirmation of: (a) the presigned URL and file-id field names on create-upload (frontend accepts
   `uploadUrl | presignedUrl | presignedPUTUrl | url`); (b) the public-URL field on complete
   (`publicUrl | url | downloadUrl`); (c) the public R2 hostname serving product images (the frontend
   currently allows `**.r2.dev`); (d) whether the presigned PUT requires the exact `Content-Type` header.

## P1 — missing domains (frontend degrades to empty states)

Categories, manufacturers, search, product reviews, services/service categories/requests/quotes, CMS
content pages, live sessions/messages, profile update, addresses, notifications, referrals.

## P2 — vendor/admin backend surface

Vendor orders list/detail/status transitions, product CRUD (offers only reference an existing
`productId`), inventory list, organization settings update, payouts/balance/ledger/KYC/analytics; admin
dashboard, orders/refunds/disputes/payouts/users/settings/audit logs. Until these exist, the `seller.*`
SDK namespace stays on the frontend routes (see the header comment in
`packages/sdk/src/endpoints/seller.ts`).

## Deployment env (Vercel)

Set these per app project in Vercel: `NEXT_PUBLIC_API_URL=https://mitdrone.vercel.app/api/v1` and
`NEXT_PUBLIC_ENABLE_MOCKS=false` for live (`true` only as an interim). No storage credentials are needed
in the frontend — uploads use the backend presigned R2 flow — so stale `NEXT_PUBLIC_CLOUDINARY_*`
variables should be removed from the vendor-dashboard project.
