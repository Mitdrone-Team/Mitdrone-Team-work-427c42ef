# MITDRONE Branding & Hero Redesign Report

**Date:** 2026-11-25  
**Scope:** Marketplace web application (`apps/marketplace-web`)

## Branding — logo replacement

### Old logo references removed

The old logo was rendered by `apps/marketplace-web/src/components/layout/logo.tsx` using
`/apple-touch-icon.png` as the brand mark. This was the single source used across:

- Desktop header (`SiteHeader` → `Logo`)
- Mobile header (`SiteHeader` → `Logo`)
- Footer (`SiteFooter` → `Logo`)
- Authentication screens (`AuthShell` → `Logo`)

### New logo location

- Clean copy: `apps/marketplace-web/public/images/branding/mitdrone-logo.png`
- Original (preserved): `apps/marketplace-web/public/images/hero image section/Glossy Blue Drone MT Logo.png`

### Logo locations updated

- `src/components/layout/logo.tsx` — `src` now points to `/images/branding/mitdrone-logo.png`
  - `object-fit: contain` (`object-contain`) preserves transparency and proportions
  - No background colour added; transparent PNG preserved
  - Not stretched/cropped; original 1230 × 1278 aspect ratio kept
  - Wordmark "Mitdrone" retained as separate accessible text element (not duplicated)
- `src/app/layout.tsx` metadata icons updated to `/icon.png` (favicon + apple touch)

### Favicon / application icons

Generated from the logo (transparency preserved):

- `apps/marketplace-web/public/icon.png` — 180 × 180 PNG (favicon + apple-touch)
- `apps/marketplace-web/public/favicon.ico` — not supported by sharp; PNG favicon used instead (modern browsers accept PNG favicon)

Metadata: `icons: { icon: '/icon.png', apple: '/icon.png' }`.

### Transparency verification

The logo is a PNG (format: png) with an alpha channel; `object-contain` ensures it renders cleanly on both light (`--background: 0 0% 100%`) and dark (`--background: 224 25% 7%`) backgrounds.

### Logo verification checklist

| Location               | Status                                                                    |
| ---------------------- | ------------------------------------------------------------------------- |
| Desktop header         | PASS — `Logo` via `SiteHeader`                                            |
| Mobile header          | PASS — same `Logo` component                                              |
| Light background       | PASS — transparent PNG, object-contain                                    |
| Dark background        | PASS — transparent PNG, object-contain                                    |
| Footer                 | PASS — `Logo` via `SiteFooter`                                            |
| Authentication screens | PASS — `Logo` via `AuthShell`                                             |
| Browser favicon        | PASS — `/icon.png` generated from logo                                    |
| Old references active  | PASS — none remain (`/apple-touch-icon.png` no longer referenced by Logo) |

---

## Hero redesign

### Removed

- Hero decorative card / glassmorphism container behind headline and text (removed)
- Card border, shadow, and rounding (removed)
- Hero gradient background (removed — replaced by supplied drone photographs)

### Kept

- Main headline ("Find the right drone for the work ahead.")
- Supporting description
- Verified sellers / buyer protection badges
- CTA structure (text and buttons sit directly over the hero background)

### Height reduction (~50%)

| Viewport   | Previous height           | New height                |
| ---------- | ------------------------- | ------------------------- |
| Mobile     | `min-h-[280px]` + `py-10` | `min-h-[150px]` + `py-6`  |
| Tablet/sm  | `min-h-[390px]` + `py-14` | `min-h-[210px]` + `py-8`  |
| Desktop/lg | `min-h-[460px]` + `py-16` | `min-h-[270px]` + `py-10` |

### Four-image slideshow

Source: `public/images/hero image section/` (four supplied drone photographs):

| #   | Filename                                   | Dimensions  | Format |
| --- | ------------------------------------------ | ----------- | ------ |
| 1   | `david-henrichs-72AYEEBJpz4-unsplash.jpg`  | 4240 × 2832 | jpeg   |
| 2   | `dose-media-DiTiYQx0mh4-unsplash.jpg`      | 4104 × 3026 | jpeg   |
| 3   | `shalom-de-leon--Pk61BMz-sY-unsplash.jpg`  | 6000 × 4000 | jpeg   |
| 4   | `jonathan-lampel-L9wrEGJjRdo-unsplash.jpg` | 2316 × 2316 | jpeg   |

### Slideshow behaviour

- Automatic rotation every 3000ms (3 seconds), looping continuously
- Smooth crossfade transitions (`transition-opacity duration-1000 ease-in-out`)
- First image loads promptly (`priority`, `decoding="async"`)
- Timers cleaned up on unmount; `visibilitychange` pauses when tab hidden, resumes on focus
- `prefers-reduced-motion`: auto-rotation paused, crossfade shortened to 300ms
- Slide indicators (small dots, active state) for manual navigation
- No layout shifts (fixed hero height, `object-cover` fill)
- No hero text animation on background change

### Blur implementation

- Soft blur `blur-[3px]` applied to the background image layer only (via Tailwind arbitrary value on the `next/image` element)
- Headline, description, CTAs, and indicators remain sharp (no blur)
- Slight scale `scale-[1.06]` compensates for blurred edges so no empty areas exposed
- Uniform translucent overlay `bg-black/25` for text contrast (uniform colour, not a gradient)

### Hero visual quality

- Background images fill the hero (`object-cover`, `object-center`, `sizes="100vw"`)
- No stretching; original proportions maintained via cover
- Compact, modern, professional layout; hero text readable against all four images

### Verification checklist

| Check                                        | Status                               |
| -------------------------------------------- | ------------------------------------ |
| Old hero card removed                        | PASS                                 |
| Previous gradient removed                    | PASS                                 |
| Exactly four supplied photographs used       | PASS                                 |
| Photographs softly blurred (background only) | PASS                                 |
| Hero content sharp and readable              | PASS                                 |
| Images change every 3 seconds                | PASS                                 |
| Slideshow loops correctly                    | PASS                                 |
| Transitions smooth                           | PASS                                 |
| Hero height ~half original                   | PASS                                 |
| Mobile + desktop presentation                | PASS                                 |
| No layout shifts / memory leaks              | PASS (timers + listeners cleaned up) |
