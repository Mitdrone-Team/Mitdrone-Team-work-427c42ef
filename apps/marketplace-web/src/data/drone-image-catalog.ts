/**
 * Centralised drone product image catalogue.
 *
 * Entries are keyed by the product `slug` (stable identifier from
 * `packages/data/src/commerce.ts` -> `buildProducts()`).
 *
 * Product photographs live in `public/images/drone image/` and are grouped by
 * filename prefix (trailing numeric index stripped), e.g.
 *   black 1.jpg / black 2.jpeg / black 3.png  ->  group "black"
 *
 * Products without a catalogue entry fall back to their existing
 * `product.images[]` (placeholder SVGs), so nothing breaks.
 */

export interface ProductImageSet {
  /** Primary image shown on product cards and as the gallery main image. */
  primary: string;
  /** All gallery images, primary first. Every path must exist locally. */
  gallery: string[];
}

/** Slug -> image set. Populated with verified matches. */
export const productImageCatalog: Record<string, ProductImageSet> = {
  'dji-mini-4-pro-fly-more-combo': {
    primary: '/images/drone image/white 1.jpg',
    gallery: ['/images/drone image/white 1.jpg', '/images/drone image/white 2.png'],
  },
  'dji-air-3-fly-more-combo': {
    primary: '/images/drone image/skyblue 1.jpg',
    gallery: ['/images/drone image/skyblue 1.jpg', '/images/drone image/skyblue 2.png'],
  },
  'dji-mavic-3-pro': {
    primary: '/images/drone image/black 1.jpg',
    gallery: [
      '/images/drone image/black 1.jpg',
      '/images/drone image/black 2.jpeg',
      '/images/drone image/black 3.png',
    ],
  },
  'dji-mavic-3-enterprise-m3e': {
    primary: '/images/drone image/camo 1.jpg',
    gallery: [
      '/images/drone image/camo 1.jpg',
      '/images/drone image/camo 2.jpg',
      '/images/drone image/camo 3.jpg',
      '/images/drone image/camo 4.jpg',
      '/images/drone image/camo 5.jpg',
    ],
  },
  'dji-mavic-3-thermal-m3t': {
    primary: '/images/drone image/dark grey 1.jpg',
    gallery: ['/images/drone image/dark grey 1.jpg', '/images/drone image/dark grey 2.jpg'],
  },
  'dji-matrice-350-rtk': {
    primary: '/images/drone image/blue 1.png',
    gallery: ['/images/drone image/blue 1.png', '/images/drone image/blue 2.png'],
  },
  'dji-agras-t50-spraying-drone': {
    primary: '/images/drone image/cam 1.jpg',
    gallery: ['/images/drone image/cam 1.jpg', '/images/drone image/cam 2.jpg'],
  },
  'dji-agras-t25-spraying-drone': {
    primary: '/images/drone image/cent 1.jpg',
    gallery: [
      '/images/drone image/cent 1.jpg',
      '/images/drone image/cent 2.jpg',
      '/images/drone image/cent 3.jpg',
      '/images/drone image/cent 4.jpg',
    ],
  },
  'dji-phantom-4-rtk': {
    primary: '/images/drone image/camera drone ash 1.png',
    gallery: [
      '/images/drone image/camera drone ash 1.png',
      '/images/drone image/camera drone ash 2.jpg',
      '/images/drone image/camera drone ash 3.jpg',
    ],
  },
  'dji-avata-2-fpv-combo': {
    primary: '/images/drone image/video big 1.png',
    gallery: [
      '/images/drone image/video big 1.png',
      '/images/drone image/video big 2.png',
      '/images/drone image/video big 3.png',
    ],
  },
  'autel-evo-lite-premium-bundle': {
    primary: '/images/drone image/sky 1.jpg',
    gallery: [
      '/images/drone image/sky 1.jpg',
      '/images/drone image/sky 2.png',
      '/images/drone image/sky 3.jpg',
      '/images/drone image/sky 4.png',
      '/images/drone image/sky 5.jpg',
    ],
  },
  'autel-evo-max-4n': {
    primary: '/images/drone image/big black 1.jpg',
    gallery: [
      '/images/drone image/big black 1.jpg',
      '/images/drone image/big black 2.jpg',
      '/images/drone image/big black 3.webp',
    ],
  },
  'autel-evo-ii-dual-640t-v3': {
    primary: '/images/drone image/fly high.jpg',
    gallery: ['/images/drone image/fly high.jpg'],
  },
  'parrot-anafi-usa': {
    primary: '/images/drone image/eyes.png',
    gallery: ['/images/drone image/eyes.png'],
  },
  'parrot-anafi-ai': {
    primary: '/images/drone image/eyes 2.jpg',
    gallery: ['/images/drone image/eyes 2.jpg'],
  },
  'skydio-x10': {
    primary: '/images/drone image/video drone.jpg',
    gallery: ['/images/drone image/video drone.jpg'],
  },
  'briech-survey-fixed-wing': {
    primary: '/images/drone image/fat 1.jpg',
    gallery: ['/images/drone image/fat 1.jpg'],
  },
  'briech-crop-sprayer-20l': {
    primary: '/images/drone image/agricultural drone.jpg',
    gallery: ['/images/drone image/agricultural drone.jpg'],
  },
  'terra-vtol-mapper': {
    primary: '/images/drone image/drone full.jpg',
    gallery: ['/images/drone image/drone full.jpg'],
  },
  'terra-inspection-quad': {
    primary: '/images/drone image/drone.jpg',
    gallery: ['/images/drone image/drone.jpg'],
  },
  'ken-drone-delivery-quad': {
    primary: '/images/drone image/red line.jpg',
    gallery: ['/images/drone image/red line.jpg'],
  },
  'ken-drone-security-patrol': {
    primary: '/images/drone image/sin3.jpg',
    gallery: ['/images/drone image/sin3.jpg'],
  },
  // ---- Battery products (public/images/drone battery/) ----
  'intelligent-flight-battery-enterprise': {
    primary: '/images/drone battery/images (1).jpg',
    gallery: [
      '/images/drone battery/images (1).jpg',
      '/images/drone battery/images (2).jpg',
      '/images/drone battery/images (3).jpg',
      '/images/drone battery/images (8).jpg',
    ],
  },
  '100w-battery-charging-hub': {
    primary: '/images/drone battery/images.jpg',
    gallery: [
      '/images/drone battery/images.jpg',
      '/images/drone battery/images (4).jpg',
      '/images/drone battery/images (5).jpg',
      '/images/drone battery/images (6).jpg',
    ],
  },
  // ---- Accessory products (public/images/drone accesories/) ----
  'low-noise-propellers-pair': {
    primary: '/images/drone accesories/images (5).jpg',
    gallery: ['/images/drone accesories/images (5).jpg'],
  },
  'nd-filter-set-nd8-16-32-64': {
    primary: '/images/drone accesories/images (4).jpg',
    gallery: ['/images/drone accesories/images (4).jpg'],
  },
  'weatherproof-drone-backpack-25l': {
    primary: '/images/drone accesories/carry_bag_for_dji_flip_fly_more_combo_drone_shop_perth.webp',
    gallery: [
      '/images/drone accesories/carry_bag_for_dji_flip_fly_more_combo_drone_shop_perth.webp',
    ],
  },
  'foldable-landing-pad-110cm': {
    primary: '/images/drone accesories/images (3).jpg',
    gallery: ['/images/drone accesories/images (3).jpg'],
  },
  'anti-collision-strobe-light': {
    primary: '/images/drone accesories/images (6).jpg',
    gallery: ['/images/drone accesories/images (6).jpg'],
  },
  // ---- Drone Equipment products (public/images/Drone Equipment/) ----
  'd-rtk-2-mobile-station': {
    primary: '/images/Drone Equipment/images (1).jpg',
    gallery: ['/images/Drone Equipment/images (1).jpg'],
  },
  'enterprise-drone-ground-control-station': {
    primary: '/images/Drone Equipment/images (2).jpg',
    gallery: ['/images/Drone Equipment/images (2).jpg'],
  },
  'aerial-survey-gnss-base-station': {
    primary: '/images/Drone Equipment/images (3).jpg',
    gallery: ['/images/Drone Equipment/images (3).jpg'],
  },
  'drone-lidar-mapping-system': {
    primary: '/images/Drone Equipment/images.jpg',
    gallery: ['/images/Drone Equipment/images.jpg'],
  },
  'portable-drone-operations-console': {
    primary: '/images/Drone Equipment/images (1).jpg',
    gallery: ['/images/Drone Equipment/images (1).jpg'],
  },
  // ---- Remaining products (Cloudinary fallback replaced with local images) ----
  'zenmuse-thermal-payload-h20t': {
    primary: '/images/drone image/power source.png',
    gallery: ['/images/drone image/power source.png'],
  },
  'gimbal-camera-module-spare': {
    primary: '/images/drone image/video drone.jpg',
    gallery: ['/images/drone image/video drone.jpg'],
  },
  'rental-dji-mavic-3-enterprise': {
    primary: '/images/drone image/black 1.jpg',
    gallery: ['/images/drone image/black 1.jpg'],
  },
  'rental-dji-mini-4-pro': {
    primary: '/images/drone image/white 1.jpg',
    gallery: ['/images/drone image/white 1.jpg'],
  },
  'rental-dji-air-3': {
    primary: '/images/drone image/skyblue 1.jpg',
    gallery: ['/images/drone image/skyblue 1.jpg'],
  },
  'rental-dji-agras-t25-per-day': {
    primary: '/images/drone image/camo 1.jpg',
    gallery: ['/images/drone image/camo 1.jpg'],
  },
  'dji-mini-3-pro-new-listing': {
    primary: '/images/drone image/blue 1.png',
    gallery: ['/images/drone image/blue 1.png'],
  },
  'mavic-3-pro-unverified-too-good-to-be-true': {
    primary: '/images/drone image/black 1.jpg',
    gallery: ['/images/drone image/black 1.jpg'],
  },
  'dji-mavic-2-pro-used': {
    primary: '/images/drone image/drone.jpg',
    gallery: ['/images/drone image/drone.jpg'],
  },
  'dji-phantom-4-pro-v2-refurbished': {
    primary: '/images/drone image/drone full.jpg',
    gallery: ['/images/drone image/drone full.jpg'],
  },
  'dji-mini-3-used-like-new': {
    primary: '/images/drone image/white 1.jpg',
    gallery: ['/images/drone image/white 1.jpg'],
  },
};

import type { ProductImage } from '@mitdrone/types';

/**
 * Look up the image set for a product. Falls back to the product's own
 * `images[]` when no custom mapping exists.
 */
export function getProductImages({ slug, fallback }: { slug: string; fallback: ProductImage[] }): {
  primary: string;
  gallery: { url: string; alt: string }[];
} {
  if (fallback[0]?.url && process.env.NEXT_PUBLIC_ENABLE_MOCKS === 'false') {
    return {
      primary: fallback[0].url,
      gallery: fallback.map((image) => ({ url: image.url, alt: image.alt ?? '' })),
    };
  }
  const mapped = productImageCatalog[slug];
  if (mapped) {
    return {
      primary: mapped.primary,
      gallery: mapped.gallery.map((url, i) => ({
        url,
        alt: i === 0 ? '' : `Alternate view ${i + 1}`,
      })),
    };
  }
  return {
    primary: `/placeholders/drone-${((fallback.length ?? 0) % 3) + 1}.svg`,
    gallery: fallback.map((_, idx) => ({
      url: `/placeholders/drone-${(idx % 3) + 1}.svg`,
      alt: `Alternate view ${idx + 1}`,
    })),
  };
}

/**
 * Available image groups discovered in `public/images/drone image/`.
 * Keyed by normalized group name; values are the local paths sorted with
 * image 1 first. Useful when manually verifying matches.
 */
export const availableImageGroups: Record<string, string[]> = {
  black: [
    '/images/drone image/black 1.jpg',
    '/images/drone image/black 2.jpeg',
    '/images/drone image/black 3.png',
  ],
  'big black': [
    '/images/drone image/big black 1.jpg',
    '/images/drone image/big black 2.jpg',
    '/images/drone image/big black 3.webp',
  ],
  blue: ['/images/drone image/blue 1.png', '/images/drone image/blue 2.png'],
  cam: ['/images/drone image/cam 1.jpg', '/images/drone image/cam 2.jpg'],
  'camera drone ash': [
    '/images/drone image/camera drone ash 1.png',
    '/images/drone image/camera drone ash 2.jpg',
    '/images/drone image/camera drone ash 3.jpg',
  ],
  camo: [
    '/images/drone image/camo 1.jpg',
    '/images/drone image/camo 2.jpg',
    '/images/drone image/camo 3.jpg',
    '/images/drone image/camo 4.jpg',
    '/images/drone image/camo 5.jpg',
  ],
  cent: [
    '/images/drone image/cent 1.jpg',
    '/images/drone image/cent 2.jpg',
    '/images/drone image/cent 3.jpg',
    '/images/drone image/cent 4.jpg',
  ],
  'dark grey': ['/images/drone image/dark grey 1.jpg', '/images/drone image/dark grey 2.jpg'],
  sky: [
    '/images/drone image/sky 1.jpg',
    '/images/drone image/sky 2.png',
    '/images/drone image/sky 3.jpg',
    '/images/drone image/sky 4.png',
    '/images/drone image/sky 5.jpg',
  ],
  skyblue: ['/images/drone image/skyblue 1.jpg', '/images/drone image/skyblue 2.png'],
  'video big': [
    '/images/drone image/video big 1.png',
    '/images/drone image/video big 2.png',
    '/images/drone image/video big 3.png',
  ],
  white: ['/images/drone image/white 1.jpg', '/images/drone image/white 2.png'],
  // ---- Battery images (public/images/drone battery/) ----
  'drone battery': [
    '/images/drone battery/images (1).jpg',
    '/images/drone battery/images (2).jpg',
    '/images/drone battery/images (3).jpg',
    '/images/drone battery/images (4).jpg',
    '/images/drone battery/images (5).jpg',
    '/images/drone battery/images (6).jpg',
    '/images/drone battery/images (8).jpg',
    '/images/drone battery/images.jpg',
  ],
  // ---- Accessory images (public/images/drone accesories/) ----
  'drone accesories': [
    '/images/drone accesories/images (1).jpg',
    '/images/drone accesories/images (2).jpg',
    '/images/drone accesories/images (3).jpg',
    '/images/drone accesories/images (4).jpg',
    '/images/drone accesories/images (5).jpg',
    '/images/drone accesories/images (6).jpg',
    '/images/drone accesories/images (7).jpg',
    '/images/drone accesories/images.jpg',
    '/images/drone accesories/$_10.jpg',
    '/images/drone accesories/carry_bag_for_dji_flip_fly_more_combo_drone_shop_perth.webp',
  ],
  // ---- Drone Equipment images (public/images/Drone Equipment/) ----
  'Drone Equipment': [
    '/images/Drone Equipment/images (1).jpg',
    '/images/Drone Equipment/images (2).jpg',
    '/images/Drone Equipment/images (3).jpg',
    '/images/Drone Equipment/images.jpg',
  ],
};
