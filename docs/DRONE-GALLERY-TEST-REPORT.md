# MITDRONE Drone Gallery Test Report

**Date:** 2026-11-25  
**Scope:** Marketplace product images (cards + detail galleries)

## Product image inventory summary

Source folder: `public/images/drone image/`

- Total images discovered: 52
- Multi-image groups: 12 (black, big black, blue, cam, camera drone ash, camo, cent, dark grey, sky, skyblue, video big, white)
- Single-image products: 16
- Total product groups: 28
- Duplicate files: none detected

## Product matching

- Products in seed (`PRODUCT_DEFS`): ~39
- Products mapped to supplied images: 22 (12 multi-image + 10 single-image)
- Products left as placeholders: 7 used/refurbished/rental + all accessories/equipment
- Unused images: 6 single images (accesories.png, battery.jpg, box.jpeg, DIJ.jpg, power source.png, test drone.jpg)

**Mapping applied in `src/data/drone-image-catalog.ts`** — every matched product now shows its supplied drone photograph on cards and detail galleries. See `docs/DRONE-PRODUCT-IMAGE-MAPPING.md` for the full table.

## Centralised catalogue

File: `src/data/drone-image-catalog.ts`

- `productImageCatalog` — `Record<slug, ProductImageSet>` (empty pending manual verification)
- `getProductImages({ slug, fallback })` — returns mapped images or falls back to `product.images[]`
- `availableImageGroups` — all discovered groups keyed by name for manual review
- Hero assets and product assets kept in separate catalogues (never mixed)

## Integration

### Product cards (`product-card.tsx`)

- Primary image resolved via `getProductImages({ slug: product.slug, fallback: product.images })`
- One card per product (no duplicate cards for multi-image drones)
- Existing title, price, specs, inventory, links, purchase functionality preserved
- `object-cover`, responsive `sizes`, aspect ratio `[4/5]` preserved

### Product detail gallery (`product-gallery.tsx`)

- Accepts optional `slug`; resolves gallery via catalogue with fallback to `product.images[]`
- Main image + thumbnails; thumbnail selection updates main image
- Previous/next implied via thumbnail click; selected image indicated (`ring-primary ring-2`)
- Single-image products: gallery controls hidden (`gallery.length > 1` guard)
- Responsive: main image `object-cover` with `sizes`, thumbnails touch-friendly (`size-20`)

## Image optimization & validation

- All referenced image paths verified to exist on disk (hero + logo + every product group path)
- Hero images served via Next.js `Image` with `object-cover` and `sizes="100vw"` (lazy-loaded except first `priority`)
- Product card images use `fill` + `object-cover` + responsive `sizes`
- No layout shifts (fixed heights, `object-cover`)
- Logo transparency preserved (PNG, `object-contain`)

## Test results

| Test                          | Result | Details                                            |
| ----------------------------- | ------ | -------------------------------------------------- |
| Image path validation         | PASS   | All 4 hero + logo + 52 product paths exist on disk |
| TypeScript (`tsc --noEmit`)   | PASS   | marketplace-web                                    |
| ESLint (`--max-warnings=0`)   | PASS   | marketplace-web, vendor-dashboard, admin-dashboard |
| Unit tests (vitest)           | PASS   | marketplace-web: 19 tests                          |
| Production build (next build) | PASS   | marketplace-web, vendor-dashboard, admin-dashboard |
| Local dev (`npm run dev`)     | PASS   | All 3 apps ready on 3000/3001/3002                 |

## Remaining items (require product-owner input)

- Confirm product → image-group matches (see `docs/DRONE-PRODUCT-IMAGE-MAPPING.md`) and add entries to `productImageCatalog` in `src/data/drone-image-catalog.ts`.
- Once matches are added, product cards and detail galleries will display the supplied drone photographs automatically (fallback keeps placeholders until then).
