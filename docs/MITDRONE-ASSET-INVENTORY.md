# MITDRONE Asset Inventory

**Date:** 2026-11-24  
**Root:** `apps/marketplace-web/public/images/`

## Asset locations

| Purpose             | Exact folder                        | Contents                              |
| ------------------- | ----------------------------------- | ------------------------------------- |
| Branding (logo)     | `public/images/branding/`           | `mitdrone-logo.png` (clean copy)      |
| Hero slideshow      | `public/images/hero image section/` | 6 drone photographs + the source logo |
| Product photographs | `public/images/drone image/`        | ~45 drone product photographs         |

> Note: The new MITDRONE logo was supplied inside `public/images/hero image section/` as `Glossy Blue Drone MT Logo.png`. A clean copy was created at `public/images/branding/mitdrone-logo.png` for use in components (avoids spaces in the URL path). The original uploaded asset is preserved untouched.

---

## A. New MITDRONE logo (branding)

| Field       | Value                                                            |
| ----------- | ---------------------------------------------------------------- |
| Source file | `public/images/hero image section/Glossy Blue Drone MT Logo.png` |
| Clean copy  | `public/images/branding/mitdrone-logo.png`                       |
| Dimensions  | 1230 × 1278 px                                                   |
| Format      | PNG (transparent background preserved)                           |
| File size   | 579,635 bytes (~566 KB)                                          |
| Description | Blue metallic drone emblem with stylized MT lettering            |

### Logo usage locations (to be updated)

- Desktop header: `apps/marketplace-web/src/components/layout/logo.tsx` — currently renders `/apple-touch-icon.png` + "Mitdrone" text
- Mobile header: same `Logo` component (used in `SiteHeader`)
- Footer: `SiteFooter` — renders `Logo`
- Authentication screens: `AuthShell` — renders `Logo`
- Browser favicon / metadata: `apps/marketplace-web/src/app/layout.tsx` — `icons: { icon: '/icon.png' }`

The `Logo` component renders an `Image` with `object-contain` so the transparent logo is not distorted or given a background.

---

## B. Hero image section (4+ hero background photographs)

The folder `public/images/hero image section/` contains **6 supplied drone photographs** plus the source logo file. The brief referenced four hero photographs; six were supplied. All six supplied photographs are catalogued below. The slideshow implementation uses a configurable `HERO_IMAGES` array so the active set can be adjusted to exactly four if required.

| #   | Filename                                    | Dimensions  | Format | Orientation | File size |
| --- | ------------------------------------------- | ----------- | ------ | ----------- | --------- |
| 1   | `cemrecan-yurtman-LQiGGt3Bt1Q-unsplash.jpg` | 3988 × 7091 | jpeg   | Portrait    | 2.49 MB   |
| 2   | `david-henrichs-72AYEEBJpz4-unsplash.jpg`   | 4240 × 2832 | jpeg   | Landscape   | 1.18 MB   |
| 3   | `dose-media-DiTiYQx0mh4-unsplash.jpg`       | 4104 × 3026 | jpeg   | Landscape   | 1.33 MB   |
| 4   | `jonathan-lampel-L9wrEGJjRdo-unsplash.jpg`  | 2316 × 2316 | jpeg   | Square      | 322.77 KB |
| 5   | `shalom-de-leon--Pk61BMz-sY-unsplash.jpg`   | 6000 × 4000 | jpeg   | Landscape   | 2.36 MB   |
| 6   | `tymek-niciak-WnEWPncYguE-unsplash.jpg`     | 3738 × 4672 | jpeg   | Portrait    | 1.20 MB   |

Also present (the source logo, NOT a hero photograph):

- `Glossy Blue Drone MT Logo.png` — 1230 × 1278, PNG, ~566 KB

All six hero photographs are high-resolution drone images suitable for full-cover hero backgrounds. They will be served through Next.js `Image` with `object-cover` and `sizes="100vw"` so they fill the hero without stretching.

---

## C. Product drone photographs (`public/images/drone image/`)

45 product photographs were discovered. Grouping by filename prefix (trailing numeric index ignored):

### Multi-image groups

| Group              | Images (primary first)                                                 | Count |
| ------------------ | ---------------------------------------------------------------------- | ----- |
| `black`            | black 1.jpg, black 2.jpeg, black 3.png                                 | 3     |
| `big black`        | big black 1.jpg, big black 2.jpg, big black 3.webp                     | 3     |
| `camo`             | camo 1.jpg … camo 5.jpg                                                | 5     |
| `cam`              | cam 1.jpg, cam 2.jpg                                                   | 2     |
| `camera drone ash` | camera drone ash 1.png, camera drone ash 2.jpg, camera drone ash 3.jpg | 3     |
| `cent`             | cent 1.jpg … cent 4.jpg                                                | 4     |
| `dark grey`        | dark grey 1.jpg, dark grey 2.jpg                                       | 2     |
| `sky`              | sky 1.jpg … sky 5.jpg                                                  | 5     |
| `skyblue`          | skyblue 1.jpg, skyblue 2.png                                           | 2     |
| `video big`        | video big 1.png, video big 2.png, video big 3.png                      | 3     |
| `white`            | white 1.jpg, white 2.png                                               | 2     |

### Single-image products (standalone)

`accesories.png`, `agricultural drone.jpg`, `battery.jpg`, `box.jpeg`, `DIJ.jpg`, `drone full.jpg`, `drone.jpg`, `eyes 2.jpg`, `eyes.png`, `fat 1.jpg`, `fly high.jpg`, `power source.png`, `red line.jpg`, `sin3.jpg`, `test drone.jpg`, `video drone.jpg`

Full per-image dimensions are recorded in `docs/DRONE-IMAGE-INVENTORY.md`.

---

## D. Notes

- No `Glossy Blue Drone MT Logo(1).png` variant exists; the supplied file is `Glossy Blue Drone MT Logo.png`.
- The logo was found inside `hero image section/` rather than at the top level of `images/`; it has been copied to `branding/mitdrone-logo.png` and the original preserved.
- Product images and hero images are kept in separate folders and will be referenced by separate catalogues (never mixed).
- Original filenames are preserved; no source image files were moved or deleted.
