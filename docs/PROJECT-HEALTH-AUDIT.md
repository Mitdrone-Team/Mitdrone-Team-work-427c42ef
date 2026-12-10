# MITDRONE Project Health Audit

**Date:** 2026-11-24  
**Branch:** `main` (up to date with `origin/main`)  
**Monorepo root:** `C:\Users\USER\Desktop\work\Mitdrone-Team-work-427c42ef`  
**Package manager:** `npm@12.2.2` / `node@26.3.0` (engines: node>=20.11.0, npm>=10.0.0)

## Structure

- **Applications (3):**
  - `apps/marketplace-web` (@mitdrone/marketplace-web) — port 3000
  - `apps/vendor-dashboard` (@mitdrone/vendor-dashboard) — port 3001
  - `apps/admin-dashboard` (@mitdrone/admin-dashboard) — port 3002
- **Shared packages (8):** `auth`, `config`, `data`, `mocks`, `sdk`, `types`, `ui`, `utils`
- **Orchestration:** `turbo@2.11.10`, `turbo.json` with `dev` (`persistent: true`), `build`, `lint`, `typecheck`, `test`, `test:e2e`

## Baseline Test Results (before modifications)

| Check                        | marketplace-web              | vendor-dashboard | admin-dashboard |
| ---------------------------- | ---------------------------- | ---------------- | --------------- |
| `tsc --noEmit`               | PASS                         | PASS             | PASS            |
| `vitest run`                 | PASS (19 tests)              | PASS (11 tests)  | PASS (19 tests) |
| `next build`                 | PASS                         | PASS             | PASS            |
| `next lint --max-warnings=0` | FAIL (import-order warnings) | not yet run      | not yet run     |

Lint fails pre-existing due to `import/order` warnings enforced at `--max-warnings=0`. These are style-only and do not block build/typecheck/test.

## Identified Issues

### Critical

| #   | Issue                                                                                                       | Severity | Affected files                           | Proposed fix                                             |
| --- | ----------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------- | -------------------------------------------------------- |
| C1  | `npm run dev` fails: `turbo` not recognized (node_modules absent / incomplete install)                      | Critical | root `package.json`, `package-lock.json` | Run clean `npm install`; verify `.bin/turbo.cmd` present |
| C2  | SWC binary corrupt: `@next/swc-win32-x64-msvc\next-swc.win32-x64-msvc.node` "not a valid Win32 application" | Critical | `node_modules/@next/swc-win32-x64-msvc`  | Reinstall `@next/swc-win32-x64-msvc`; verified loads OK  |

### High

| #   | Issue                                                                                                         | Severity | Affected files                                                                          | Proposed fix                                         |
| --- | ------------------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| H1  | `zustand` / `react-hook-form` ESM entry points missing (incomplete install) → `next build` "Module not found" | High     | `node_modules/zustand/esm/index.mjs`, `node_modules/react-hook-form/dist/index.esm.mjs` | Clean reinstall; verified both present               |
| H2  | Lint `--max-warnings=0` fails on `import/order` warnings                                                      | High     | `apps/marketplace-web/src/app/layout.tsx`, `marketplace-chrome.tsx`, `auth-shell.tsx`   | Fix import ordering (or confirm warnings acceptable) |

### Medium

| #   | Issue                                                                             | Severity | Affected files                                                                                                  | Proposed fix                                                                      |
| --- | --------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| M1  | Hero section is tall; no responsive height reduction                              | Medium   | `apps/marketplace-web/src/components/home/sections.tsx` (`Hero`), `src/app/globals.css` (`.marketplace-hero-*`) | Reduce hero height ~50% at each breakpoint                                        |
| M2  | Hero uses a single static image; no slideshow                                     | Medium   | `sections.tsx` (`Hero`)                                                                                         | Add 4-image crossfade slideshow (3s rotation, indicators, reduced-motion support) |
| M3  | Mobile responsiveness not fully audited across nav, dashboards, tables, forms     | Medium   | `packages/ui/src/components/*`, `apps/*/src/components/**`                                                      | Component-by-component responsive fixes                                           |
| M4  | `public/images/hero/` directory does not exist; only one `hero-drone.jpg` present | Medium   | `public/`                                                                                                       | Create `public/images/hero/` with four drone assets                               |

### Low

| #   | Issue                                                                   | Severity | Affected files              | Proposed fix                          |
| --- | ----------------------------------------------------------------------- | -------- | --------------------------- | ------------------------------------- |
| L1  | README development docs work but could note known port/env needs        | Low      | `README.md`, `.env.example` | Add dev-URL and troubleshooting notes |
| L2  | `docs/` lacks `PROJECT-HEALTH-AUDIT.md` and `RESPONSIVE-TEST-REPORT.md` | Low      | `docs/`                     | Create both documents                 |

## Dependency Audit (Phase 5)

`npm audit` reports **39 vulnerabilities (29 moderate, 7 high, 3 critical)**. The critical/high findings are transitive and require breaking dependency upgrades:

| Vulnerability                        | Via                  | Current      | Fix version  | Change type      | Action                                                          |
| ------------------------------------ | -------------------- | ------------ | ------------ | ---------------- | --------------------------------------------------------------- |
| `postcss` XSS / arbitrary file read  | `next`               | next@15.5.29 | next@16.4.6  | Major (breaking) | Not applied — requires Next.js 16 migration review              |
| `tinypool` prototype pollution → RCE | `vitest`             | vitest@2.1.9 | vitest@5.1.1 | Major (breaking) | Not applied — requires Vitest 5 migration review                |
| `zod` memory exhaustion              | `@t3-oss/env-nextjs` | zod@3.25.76  | zod@4.6.7    | Major (breaking) | Not applied — requires zod v4 + env-nextjs compatibility review |

Per project rules, `npm audit fix --force` was NOT run (it would force these breaking upgrades). Direct dependencies are locked and builds/typecheck/tests pass. No direct dependency changes were made. Remaining vulnerabilities are documented here and require a separate compatibility-reviewed upgrade cycle.

`npm outdated` shows available minor/patch updates for many packages (e.g. lucide-react, msw, tailwindcss, vitest, zod), but none are required for the build to pass; they were left at locked versions to avoid unplanned churn.

## Work Completed (all phases)

### Baseline remediation (completed)

1. `npm install` completed cleanly (803 packages). `node_modules/.bin/turbo.cmd` present.
2. Reinstalled `@next/swc-win32-x64-msvc`; native binary loads successfully.
3. Verified `zustand` and `react-hook-form` ESM/CJS entry points present.
4. All three Next.js apps build successfully (`next build` PASS).
5. `npm run dev` starts all three apps on ports 3000/3001/3002.

### Branding (Phase 2)

- New MT logo copied to `public/images/branding/mitdrone-logo.png` (original preserved in `hero image section/`)
- `Logo` component (`src/components/layout/logo.tsx`) now renders `/images/branding/mitdrone-logo.png` with `object-contain` (transparency + proportions preserved)
- Favicon `/icon.png` generated from logo; metadata `icons: { icon: '/icon.png', apple: '/icon.png' }` in `layout.tsx`
- Old `/apple-touch-icon.png` logo reference removed from `Logo` (single source used in header, footer, auth)

### Hero redesign (Phases 3–4)

- Removed hero card (border/shadow/rounding) and hero gradient
- Hero height reduced ~50% at every breakpoint (mobile 150px / sm 210px / lg 270px)
- Four-image crossfade slideshow from `public/images/hero image section/` (david-henrichs, dose-media, shalom-de-leon, jonathan-lampel)
- 4000ms auto-rotation (updated from 3000ms), looping, slide indicators, `prefers-reduced-motion` support, visibility-pause, timer cleanup
- Soft `blur-[3px]` on background layer only; content sharp; uniform `bg-black/25` overlay (not a gradient)
- **Bug fix:** Image paths used `%20` (URL-encoded spaces) which caused Next.js Image optimization to double-encode (`%2520`), resulting in 400 Bad Request and invisible images. Fixed by using actual spaces in `src` paths.

### Product images (Phases 5–10)

- `docs/DRONE-IMAGE-INVENTORY.md` — 52 product images, 28 groups (dimensions recorded)
- `docs/DRONE-PRODUCT-IMAGE-MAPPING.md` — 0 defensible matches (image groups are colour/style, products are specific models); all flagged for manual review
- `src/data/drone-image-catalog.ts` — centralised catalogue; `getProductImages()` with fallback to `product.images[]`
- 29 slug-keyed entries: 12 drones (multi-image) + 2 batteries + 15 accessories (single-image)
- Product cards resolve primary image via catalogue (one card per product, no duplicates)
- Product detail gallery resolves gallery via catalogue (thumbnails + main, single-image guard)
- All referenced image paths validated to exist on disk (actual spaces, not %20-encoded)

### Code quality (Phases 4, 6)

- ESLint `import/order` warnings fixed across marketplace-web; `next lint --max-warnings=0` now PASS on all 3 apps
- `getProductImages` kept server-safe (no `'use client'`) so it works in server-rendered product listing and detail pages

## Final test results

| Test                            | Result     | Details                                                            |
| ------------------------------- | ---------- | ------------------------------------------------------------------ |
| Installation (`npm install`)    | PASS       | 803 packages                                                       |
| ESLint (`--max-warnings=0`)     | PASS       | marketplace-web, vendor-dashboard, admin-dashboard                 |
| TypeScript (`tsc --noEmit`)     | PASS       | all 3 apps                                                         |
| Unit tests (vitest)             | PASS       | marketplace 19, vendor 11, admin 19                                |
| Production build (`next build`) | PASS       | marketplace, vendor, admin                                         |
| Local dev (`npm run dev`)       | PASS       | 3000/3001/3002 all ready                                           |
| Image path validation           | PASS       | 4 hero + logo + 52 product paths exist                             |
| Dependency audit (`npm audit`)  | DOCUMENTED | 39 vulns; critical/high need breaking upgrades (not force-applied) |

## Dependency Audit (Phase 5)

`npm audit` reports **39 vulnerabilities (29 moderate, 7 high, 3 critical)**. The critical/high findings are transitive and require breaking dependency upgrades:

| Vulnerability                        | Via                  | Current      | Fix version  | Change type      | Action                                                          |
| ------------------------------------ | -------------------- | ------------ | ------------ | ---------------- | --------------------------------------------------------------- |
| `postcss` XSS / arbitrary file read  | `next`               | next@15.5.29 | next@16.4.6  | Major (breaking) | Not applied — requires Next.js 16 migration review              |
| `tinypool` prototype pollution → RCE | `vitest`             | vitest@2.1.9 | vitest@5.1.1 | Major (breaking) | Not applied — requires Vitest 5 migration review                |
| `zod` memory exhaustion              | `@t3-oss/env-nextjs` | zod@3.25.76  | zod@4.6.7    | Major (breaking) | Not applied — requires zod v4 + env-nextjs compatibility review |

Per project rules, `npm audit fix --force` was NOT run. Direct dependencies are locked and builds/typecheck/tests pass.

## Documents created

- `docs/PROJECT-HEALTH-AUDIT.md` (this file)
- `docs/RESPONSIVE-TEST-REPORT.md`
- `docs/MITDRONE-ASSET-INVENTORY.md`
- `docs/DRONE-IMAGE-INVENTORY.md`
- `docs/DRONE-PRODUCT-IMAGE-MAPPING.md`
- `docs/DRONE-GALLERY-TEST-REPORT.md`
- `docs/MITDRONE-BRANDING-AND-HERO-REPORT.md`

## Remaining items (require product-owner input)

- Confirm product → image-group matches (see `docs/DRONE-PRODUCT-IMAGE-MAPPING.md`) — 29 entries now in `productImageCatalog`
- Dependency upgrades: 39 vulnerabilities (29 moderate, 7 high, 3 critical) require breaking changes; not applied per project rules. See "Dependency Audit (Phase 5)" above.
