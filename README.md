# MITDRONE

Frontend-only drone marketplace monorepo. The marketplace, vendor dashboard and admin dashboard use a shared typed SDK and MSW-backed demo data. The mock setup is for development and demonstrations; it is not production authentication or payment processing.

| App              | Path                    | Port |
| ---------------- | ----------------------- | ---- |
| Marketplace      | `apps/marketplace-web`  | 3000 |
| Vendor dashboard | `apps/vendor-dashboard` | 3001 |
| Admin dashboard  | `apps/admin-dashboard`  | 3002 |

## Requirements and startup

- Node.js 22.12 or newer within the Node 22 release line
- npm 10 or newer

```bash
nvm use
npm install
npx playwright install chromium # one-time browser install for E2E tests
npm run dev
```

Each app has a `.env.example`. Copy the relevant file to that app's `.env.local` when changing settings. Defaults enable mocks and use the local API URL `http://localhost:4000/api/v1`; no backend is needed for the demo.

## Public storefront URL

Run `npm run build` and `npm start` on the storefront service. The start command serves the marketplace and Seller Hub on the same public origin. Seller pages and assets are routed under `/seller`, with the Seller Hub listening privately on port 3001. Set `NEXT_PUBLIC_APP_URL` to the public storefront origin and let the marketplace listen on Railway's `PORT`.

On Vercel, set `VENDOR_DASHBOARD_URL` to the Seller Hub deployment origin (or origin + `/seller`) so the `/seller` rewrite can reach it; the marketplace build fails on Vercel when this variable is missing.

## Demo accounts

All seeded accounts use `Password123!`.

| App                  | Account                                |
| -------------------- | -------------------------------------- |
| Marketplace customer | `ibrahim@mitdrone.test`                |
| Vendor owner         | `vendor@mitdrone.test`                 |
| Vendor staff         | `staff@mitdrone.test`                  |
| Pending vendor       | `owner@newwave-aviation.mitdrone.test` |
| Admin                | `admin@mitdrone.test`                  |
| Super admin          | `superadmin@mitdrone.test`             |
| Support              | `support@mitdrone.test`                |

## Useful commands

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e
```

The E2E runner builds the three apps, then starts each production server in sequence. If ports 3000–3002 are already in use, choose a free consecutive range before running it. In PowerShell:

```powershell
$env:MITDRONE_E2E_PORT_BASE = '3100'
npm run test:e2e
```

## Mock and payment behavior

Mock routing depends on the app runtime. Marketplace browser requests use the MSW worker, marketplace Server Component requests use the in-process mock fetch adapter, and vendor/admin dashboard browser SDK requests call the same mock fetch handler directly. This keeps dashboard mocks working when the SDK API URL uses another origin. Set `NEXT_PUBLIC_ENABLE_MOCKS=false` and point `NEXT_PUBLIC_API_URL` to the backend to use a real API. See [the backend integration matrix](docs/backend-integration-matrix.md) before switching environments.

The default `pk_test_mitdrone_mock` value selects the local mock card form. A real Stripe test publishable key selects Stripe Elements, which contacts Stripe to create a PaymentMethod; order confirmation remains mocked until the API is replaced. No live charge is made by this frontend demo.

For a live single-offer sale, set `NEXT_PUBLIC_ENABLE_MOCKS=false` and
`NEXT_PUBLIC_PAYSTACK_ENABLED=true`. Use a marketplace and API deployment that
can share the backend's cookie-based session, such as HTTPS subdomains of the
same site. Configure the backend's `PAYSTACK_CALLBACK_URL` to the marketplace
`/payment/complete` URL. The backend quotes the price and starts hosted
checkout; the marketplace verifies the result with the backend. Orders awaiting
payment can be resumed from order history. Coupons, variants, and multi-offer
payments remain demo-only.

Mock authentication is not a security boundary. The backend must issue and verify production
sessions using the documented HTTP-only cookie; no session credentials belong in Web Storage.

## Platform commission

Administrators can change the system rate under Platform settings. The backend
migration starts the rate at 8%. New orders record the rate in effect at creation
and calculate the fee on the item subtotal, excluding tax, delivery and deposits.
The buyer's total is unchanged. Vendor listing forms show the current rate.
Paystack still collects the full order total, with no automatic split payout.

## API contract

The SDK and MSW handlers share route patterns from `packages/types/src/routes.ts`. Backend integration status, endpoint coverage, and known frontend/backend mismatches are documented in the [backend integration matrix](docs/backend-integration-matrix.md). The backend's own API documentation is at [mitdrone.vercel.app/docs](https://mitdrone.vercel.app/docs) (OpenAPI JSON: `https://mitdrone.vercel.app/docs/openapi.json`); open backend requests are tracked in [backend requests](docs/backend-requests-2026-12-10.md).

## Current demo limitations

- Live sessions use a placeholder player, mock chat, and mock Q&A.
- Rental listings can be browsed and requested; vendor rental listing is marked as coming soon.
- Product and document uploads use local placeholder assets.
- Compliance copy is editorial placeholder content and requires Mitdrone compliance review before publication.
- Seeded manufacturers and marketplace metrics are illustrative demo data.
