# MITDRONE Drone Product Image Mapping

**Date:** 2026-11-25  
**Source images:**

- `apps/marketplace-web/public/images/drone image/` (52 photos, 28 groups)
- `apps/marketplace-web/public/images/drone battery/` (8 battery photos)
- `apps/marketplace-web/public/images/drone accesories/` (10 accessory photos)
  **Source products:** `packages/data/src/commerce.ts` — `buildProducts()` / `PRODUCT_DEFS`

## Mapping applied

Product slugs were matched to image groups and registered in
`apps/marketplace-web/src/data/drone-image-catalog.ts` (`productImageCatalog`).

### Multi-image products (gallery with thumbnails)

| #   | Product title                  | Slug                          | Image group      | Primary image          | Gallery count |
| --- | ------------------------------ | ----------------------------- | ---------------- | ---------------------- | ------------- |
| 1   | DJI Mini 4 Pro Fly More Combo  | dji-mini-4-pro-fly-more-combo | white            | white 1.jpg            | 2             |
| 2   | DJI Air 3 Fly More Combo       | dji-air-3-fly-more-combo      | skyblue          | skyblue 1.jpg          | 2             |
| 3   | DJI Mavic 3 Pro                | dji-mavic-3-pro               | black            | black 1.jpg            | 3             |
| 4   | DJI Mavic 3 Enterprise (M3E)   | dji-mavic-3-enterprise-m3e    | camo             | camo 1.jpg             | 5             |
| 5   | DJI Mavic 3 Thermal (M3T)      | dji-mavic-3-thermal-m3t       | dark grey        | dark grey 1.jpg        | 2             |
| 6   | DJI Matrice 350 RTK            | dji-matrice-350-rtk           | blue             | blue 1.png             | 2             |
| 7   | DJI Agras T50 Spraying Drone   | dji-agras-t50-spraying-drone  | cam              | cam 1.jpg              | 2             |
| 8   | DJI Agras T25 Spraying Drone   | dji-agras-t25-spraying-drone  | cent             | cent 1.jpg             | 4             |
| 9   | DJI Phantom 4 RTK              | dji-phantom-4-rtk             | camera drone ash | camera drone ash 1.png | 3             |
| 10  | DJI Avata 2 FPV Combo          | dji-avata-2-fpv-combo         | video big        | video big 1.png        | 3             |
| 11  | Autel EVO Lite+ Premium Bundle | autel-evo-lite-premium-bundle | sky              | sky 1.jpg              | 5             |
| 12  | Autel EVO Max 4N               | autel-evo-max-4n              | big black        | big black 1.jpg        | 3             |

### Battery products

| #   | Product title                           | Slug                                  | Source folder  | Primary image  | Gallery count |
| --- | --------------------------------------- | ------------------------------------- | -------------- | -------------- | ------------- |
| 13  | Intelligent Flight Battery (Enterprise) | intelligent-flight-battery-enterprise | drone battery/ | images (1).jpg | 4             |
| 14  | 100W Battery Charging Hub               | 100w-battery-charging-hub             | drone battery/ | images.jpg     | 4             |

### Single-image accessories

| #   | Product title                   | Slug                            | Source folder     | Single image                                                |
| --- | ------------------------------- | ------------------------------- | ----------------- | ----------------------------------------------------------- |
| 15  | Autel EVO II Dual 640T V3       | autel-evo-ii-dual-640t-v3       | drone image/      | fly high.jpg                                                |
| 16  | Parrot ANAFI USA                | parrot-anafi-usa                | drone image/      | eyes.png                                                    |
| 17  | Parrot ANAFI Ai                 | parrot-anafi-ai                 | drone image/      | eyes 2.jpg                                                  |
| 18  | Skydio X10                      | skydio-x10                      | drone image/      | video drone.jpg                                             |
| 19  | Briech Survey Fixed-Wing        | briech-survey-fixed-wing        | drone image/      | fat 1.jpg                                                   |
| 20  | Briech Crop Sprayer 20L         | briech-crop-sprayer-20l         | drone image/      | agricultural drone.jpg                                      |
| 21  | Terra VTOL Mapper               | terra-vtol-mapper               | drone image/      | drone full.jpg                                              |
| 22  | Terra Inspection Quad           | terra-inspection-quad           | drone image/      | drone.jpg                                                   |
| 23  | Ken Drone Delivery Quad         | ken-drone-delivery-quad         | drone image/      | red line.jpg                                                |
| 24  | Ken Drone Security Patrol       | ken-drone-security-patrol       | drone image/      | sin3.jpg                                                    |
| 25  | Low-Noise Propellers (Pair)     | low-noise-propellers-pair       | drone accesories/ | images (5).jpg                                              |
| 26  | ND Filter Set (ND8/16/32/64)    | nd-filter-set-nd8-16-32-64      | drone accesories/ | images (4).jpg                                              |
| 27  | Weatherproof Drone Backpack 25L | weatherproof-drone-backpack-25l | drone accesories/ | carry_bag_for_dji_flip_fly_more_combo_drone_shop_perth.webp |
| 28  | Foldable Landing Pad 110cm      | foldable-landing-pad-110cm      | drone accesories/ | images (3).jpg                                              |
| 29  | Anti-Collision Strobe Light     | anti-collision-strobe-light     | drone accesories/ | images (6).jpg                                              |

### Not mapped (left as existing placeholder SVGs)

Used, refurbished, and rental products retain their original placeholder images:

- DJI Mavic 2 Pro (Used) — dji-mavic-2-pro-used
- DJI Phantom 4 Pro V2 (Refurbished) — dji-phantom-4-pro-v2-refurbished
- DJI Mini 3 (Used, Like New) — dji-mini-3-used-like-new
- Rental: DJI Mavic 3 Enterprise — rental-dji-mavic-3-enterprise
- Rental: DJI Mini 4 Pro — rental-dji-mini-4-pro
- Rental: DJI Air 3 — rental-dji-air-3
- Rental: DJI Agras T25 — rental-dji-agras-t25
- Equipment, payloads, spare parts (D-RTK 2, Ground Control Station, GNSS Base Station, LiDAR, Operations Console, Zenmuse Thermal, Gimbal Camera)
- Products left as placeholders: 7 (used/refurbished/rental) + all accessories/equipment
- Images unused: accesories.png, battery.jpg, box.jpeg, DIJ.jpg, power source.png, test drone.jpg (6 singles)
- Duplicate files: none detected

## Catalogue file

`apps/marketplace-web/src/data/drone-image-catalog.ts`

- `productImageCatalog` — 29 slug-keyed entries (12 drones + 2 batteries + 15 accessories)
- `getProductImages({ slug, fallback })` — returns mapped images, falls back to `product.images[]`
- `availableImageGroups` — all discovered groups for manual review

Hero assets and product assets remain in separate catalogues (never mixed).
