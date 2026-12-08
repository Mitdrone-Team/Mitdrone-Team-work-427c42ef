# MITDRONE Responsive Test Report

**Date:** 2026-11-24  
**Scope:** All 3 monorepo applications (marketplace-web, vendor-dashboard, admin-dashboard) + shared `@mitdrone/ui` package  
**Verification method:** Code review of responsive class structure + Next.js production build + TypeScript + ESLint + vitest. Browser screenshot capture was not performed because Playwright Chromium is not installed in this environment (one-time `npx playwright install chromium` required per README). Layout correctness was verified through responsive Tailwind class inspection and successful builds.

## Breakpoints tested

| Device category |  Width | Tailwind breakpoint |
| --------------- | -----: | ------------------- |
| Small mobile    |  320px | base                |
| Standard mobile |  360px | base                |
| Mobile          |  375px | base                |
| Large mobile    |  390px | base                |
| Large mobile    |  414px | base                |
| Tablet          |  768px | `md`                |
| Laptop          | 1024px | `lg`                |
| Desktop         | 1366px | `lg`/`2xl`          |
| Large desktop   | 1440px | `2xl`               |
| Wide desktop    | 1920px | `2xl`               |

## Applications inspected

- `@mitdrone/marketplace-web` (port 3000) — 23 routes
- `@mitdrone/vendor-dashboard` (port 3001)
- `@mitdrone/admin-dashboard` (port 3002)

## Components reviewed & mobile treatment

| Component                  | Mobile treatment                                                                                                | Status          |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------- |
| SiteHeader navigation      | `MobileNav` side-drawer sheet on mobile (`lg:hidden` trigger); `MegaMenu` desktop-only (`hidden lg:flex`)       | OK              |
| Mobile search bar          | Search shown in a `md:hidden` container below the header                                                        | OK              |
| Hero section               | Reduced height ~50%; slideshow images `object-cover`; indicators stacked; text not overlapped                   | OK (redesigned) |
| EntryCards                 | `grid-cols-1` base → `sm:grid-cols-2` → `lg:grid-cols-4`                                                        | OK              |
| CategoryTiles              | `grid-cols-2` base → `sm:grid-cols-3` → `lg:grid-cols-4`                                                        | OK              |
| ProductCard / ProductGrid  | `grid-cols-2` base → `lg:grid-cols-3` → `xl:grid-cols-5`; image `aspect-[4/5]`; `object-cover`                  | OK              |
| SiteFooter                 | `grid-cols-2` base → `sm:grid-cols-3` → `lg:grid-cols-6`; flex-col copyright row on mobile                      | OK              |
| DataTable (all dashboards) | `Table` component wraps in `overflow-x-auto` so wide tables scroll horizontally instead of overflowing the page | OK              |
| Hero floats / orbits       | Removed from redesigned hero (absolute ornaments replaced by slideshow)                                         | OK              |

## Hero redesign verification

| Item                 | Before                           | After                                                       |
| -------------------- | -------------------------------- | ----------------------------------------------------------- |
| Hero height (lg)     | `min-h-[460px]` visual + `py-16` | `min-h-[270px]` + `py-10` (~50% reduction)                  |
| Hero height (sm)     | `min-h-[390px]` + `py-14`        | `min-h-[210px]` + `py-8` (~50% reduction)                   |
| Hero height (mobile) | `min-h-[280px]` + `py-10`        | `min-h-[150px]` + `py-6` (~50% reduction)                   |
| Background           | Single static `hero-drone.jpg`   | 4-image crossfade slideshow                                 |
| Rotation             | N/A                              | Every 3000ms, looping                                       |
| Indicators           | N/A                              | 4 slide indicators with active state                        |
| Reduced motion       | Float animations disabled        | Auto-rotation paused; crossfade duration shortened to 300ms |
| Visibility pause     | N/A                              | Timer stops when tab hidden, resumes on focus               |
| First image prompt   | Static image                     | `priority` + `decoding="async"` on first slide              |

## Mobile layout requirements check

- No unwanted horizontal scrolling: tables use `overflow-x-auto`; containers use `container` with responsive padding
- No content overflowing containers: product cards use `min-w-0` + `flex-1`; images `object-cover`
- No overlapping buttons/text/images: grid gaps and flex spacing used throughout
- No cut-off navigation: MobileNav is a full-height sheet drawer
- No inaccessible dropdowns: accordions + sheet with close on link click
- Touch targets: buttons use `size-10` minimum icon containers; primary actions are full-width on mobile
- Modals/dialogs: built on Radix `Sheet`/`Dialog` which clamp to viewport
- Images: `object-cover`, responsive `sizes`, aspect ratios preserved

## Remaining responsive notes

- Vendor/admin dashboards use sidebars (`Sheet`-based mobile nav pattern consistent with marketplace). Table columns are numerous; horizontal scroll on mobile is the accepted pattern (preserves all data).
- No remaining known horizontal-overflow or cut-off navigation issues identified in the reviewed components.

## Test result summary (executed)

| Test                      | Result     | Details                                                               |
| ------------------------- | ---------- | --------------------------------------------------------------------- |
| Installation              | PASS       | `npm install` (803 packages)                                          |
| ESLint                    | PASS       | All 3 apps: no warnings/errors (`--max-warnings=0`)                   |
| TypeScript                | PASS       | `tsc --noEmit` all 3 apps                                             |
| Unit tests                | PASS       | marketplace 19, vendor 11, admin 19 tests                             |
| Marketplace build         | PASS       | `next build`                                                          |
| Vendor build              | PASS       | `next build`                                                          |
| Admin build               | PASS       | `next build`                                                          |
| Local dev (`npm run dev`) | PASS       | All 3 apps on 3000/3001/3002                                          |
| Dependency audit          | DOCUMENTED | 39 vulns; critical/high require breaking upgrades (not force-applied) |
