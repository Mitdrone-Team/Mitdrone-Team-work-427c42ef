import 'server-only';

import { buildContentPages } from '@mitdrone/data';
import { isApiError, type ProductQuery } from '@mitdrone/sdk';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import {
  normalizeBackendOfferList,
  normalizeBackendProductList,
  extractBackendItems,
} from './normalization';
import { REVALIDATE_SECONDS, serverApi } from './server-api';

import type {
  ContentSection,
  PageParams,
  Paginated,
  SearchResults,
  HealthLiveResponse,
  RegistrationTermsResponse,
} from '@mitdrone/types';

const next = { revalidate: REVALIDATE_SECONDS };
const vendorCache = process.env.NEXT_PUBLIC_ENABLE_MOCKS === 'false' ? { revalidate: 0 } : next;

/**
 * Turns an API 404 into Next's notFound(); rethrows everything else to the
 * error boundary. A 401 on a public detail getter means the underlying
 * endpoint is auth-only on the live backend (e.g. organizations), so the
 * resource is not publicly available — also a notFound.
 */
async function orNotFound<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    if (isApiError(error) && (error.status === 404 || error.status === 401)) notFound();
    throw error;
  }
}

/**
 * List getters for domains with no backend equivalent (categories,
 * manufacturers, services, content, live, search, public vendor directory —
 * see docs/backend-integration-matrix.md) degrade to empty results when the
 * live backend answers 404 (endpoint absent) or 401 (auth-only endpoint such
 * as GET /organizations), so SSG and public pages render empty states
 * instead of crashing. In mock mode these endpoints exist and the fallback
 * never triggers.
 */
async function orEmpty<T>(promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    if (isApiError(error) && (error.status === 404 || error.status === 401)) return fallback;
    throw error;
  }
}

const emptyPaginated = <T>(pageSize?: number): Paginated<T> => ({
  data: [],
  meta: { page: 1, pageSize: pageSize ?? 20, total: 0, totalPages: 0 },
});

/** Defensively extracts image URLs from a catalog-images response (live shape is undocumented). */
function extractImageUrls(response: unknown): string[] {
  const list: unknown[] = Array.isArray(response)
    ? response
    : Array.isArray((response as { images?: unknown })?.images)
      ? ((response as { images: unknown[] }).images as unknown[])
      : Array.isArray((response as { data?: unknown })?.data)
        ? ((response as { data: unknown[] }).data as unknown[])
        : [];
  const urls: string[] = [];
  for (const item of list) {
    if (typeof item === 'string' && item.length > 0) {
      urls.push(item);
    } else if (typeof item === 'object' && item !== null) {
      const record = item as Record<string, unknown>;
      const url = record.url ?? record.publicUrl ?? record.src;
      if (typeof url === 'string' && url.length > 0) urls.push(url);
    }
  }
  return urls;
}

export const getProducts = async (query: ProductQuery = {}) =>
  (await serverApi()).catalog.products(query, { next });
export const getProduct = cache(async (slug: string) => {
  const product = await orNotFound((await serverApi()).catalog.product(slug, { next }));
  // Published images are served by the backend catalog images endpoints;
  // prefer their URLs and fall back to the images embedded in the offer.
  try {
    const published = await (await serverApi()).backend.catalog.offerImages(product.id);
    const urls = extractImageUrls(published);
    if (urls.length > 0) {
      return {
        ...product,
        images: urls.map((url, i) => ({
          url,
          alt: i === 0 ? product.title : `${product.title} view ${i + 1}`,
        })),
      };
    }
  } catch {
    // Keep the embedded offer images.
  }
  return product;
});
export const getReviews = async (productId: string, query: PageParams = {}) =>
  orEmpty((await serverApi()).catalog.reviews(productId, query), emptyPaginated(query.pageSize));
export const getCategories = cache(async () =>
  orEmpty((await serverApi()).catalog.categories({}, { next }), []),
);
export const getVendors = async (query: PageParams & { type?: string; state?: string } = {}) =>
  orEmpty(
    (await serverApi()).catalog.vendors(query, { next: vendorCache }),
    emptyPaginated(query.pageSize),
  );
export const getManufacturers = async (query: PageParams & { nigerian?: boolean } = {}) =>
  orEmpty(
    (await serverApi()).catalog.manufacturers(query, { next }),
    emptyPaginated(query.pageSize),
  );
export const getServices = async (query: PageParams & { category?: string; state?: string } = {}) =>
  orEmpty((await serverApi()).services.list(query, { next }), emptyPaginated(query.pageSize));
export const getServiceCategories = cache(async () =>
  orEmpty((await serverApi()).services.categories({ next }), []),
);
export const getLiveSessions = async () =>
  orEmpty((await serverApi()).live.sessions({ pageSize: 4 }, { next }), emptyPaginated(4));

export const getVendor = cache(async (slug: string) =>
  orNotFound((await serverApi()).catalog.vendor(slug, { next: vendorCache })),
);
export const getManufacturer = cache(async (slug: string) =>
  orNotFound((await serverApi()).catalog.manufacturer(slug, { next })),
);
export const getService = cache(async (slug: string) =>
  orNotFound((await serverApi()).services.detail(slug, { next })),
);
export const getSearch = async (q: string) =>
  orEmpty((await serverApi()).catalog.search(q, { next }), {
    products: [],
    vendors: [],
    manufacturers: [],
    services: [],
    categories: [],
  } satisfies SearchResults);
export const getLiveSession = cache(async (id: string) =>
  orNotFound((await serverApi()).live.session(id, { next: { revalidate: 15 } })),
);
export const getLiveSessionsBy = async (
  query: Parameters<Awaited<ReturnType<typeof serverApi>>['live']['sessions']>[0] = {},
) =>
  orEmpty(
    (await serverApi()).live.sessions(query, { next: { revalidate: 15 } }),
    emptyPaginated(query.pageSize),
  );
const publicInfoPages = buildContentPages().filter(
  (page) => page.section === 'company' || page.section === 'support',
);

export const getContentPages = cache(async (section?: ContentSection) => {
  if (section === 'company' || section === 'support') {
    return publicInfoPages.filter((page) => page.section === section);
  }
  const pages = await orEmpty((await serverApi()).content.pages(section, { next }), []);
  return section
    ? pages
    : [
        ...publicInfoPages,
        ...pages.filter((page) => page.section !== 'company' && page.section !== 'support'),
      ];
});
export const getContentPage = cache(async (slug: string, section: ContentSection) => {
  if (section === 'company' || section === 'support') {
    const page = publicInfoPages.find((page) => page.slug === slug && page.section === section);
    if (!page) notFound();
    return page;
  }
  return orNotFound((await serverApi()).content.page(slug, { next }));
});

/* ------------------------------------------------------------------ backend */
export const getBackendHealthLive = async (): Promise<HealthLiveResponse | undefined> => {
  try {
    return (await serverApi()).backend.health.live();
  } catch {
    return undefined;
  }
};

export const getBackendHealthReady = async (): Promise<boolean> => {
  try {
    await (await serverApi()).backend.health.ready();
    return true;
  } catch {
    return false;
  }
};

export const getBackendRegistrationTerms = async (): Promise<
  RegistrationTermsResponse | undefined
> => {
  try {
    return (await serverApi()).backend.auth.registrationTerms();
  } catch {
    return undefined;
  }
};

export const getBackendCatalogOffers = async (
  query: {
    mode?: 'SALE' | 'RENTAL';
    page?: number;
    limit?: number;
  } = {},
) => {
  const raw = await (await serverApi()).backend.catalog.offers(query);
  const offers = normalizeBackendOfferList(raw);
  return {
    data: offers,
    meta: { total: offers.length, page: query.page ?? 1, totalPages: 1 },
  };
};

export const getBackendCatalogProducts = async (
  query: {
    page?: number;
    limit?: number;
  } = {},
) => {
  const raw = await (await serverApi()).backend.catalog.products(query);
  const products = normalizeBackendProductList(raw);
  return {
    data: products,
    meta: { total: products.length, page: query.page ?? 1, totalPages: 1 },
  };
};

export const getBackendOrders = async (
  query: {
    page?: number;
    limit?: number;
  } = {},
) => {
  const raw = await (await serverApi()).backend.orders.list(query);
  const items = extractBackendItems(raw, ['orders', 'data']);
  return {
    data: items,
    meta: { total: items.length, page: query.page ?? 1, totalPages: 1 },
  };
};

export const getBackendOrder = async (orderId: string) => {
  return (await serverApi()).backend.orders.detail(orderId);
};

export const getBackendReservations = async (
  query: {
    page?: number;
    limit?: number;
  } = {},
) => {
  const raw = await (await serverApi()).backend.reservations.list(query);
  const items = extractBackendItems(raw, ['reservations', 'data']);
  return {
    data: items,
    meta: { total: items.length, page: query.page ?? 1, totalPages: 1 },
  };
};

export const getBackendOfferAvailability = async (
  offerId: string,
  query?: { startsAt?: string; endsAt?: string },
) => {
  return (await serverApi()).backend.catalog.availability(offerId, query);
};

export const getBackendOrganizations = async (
  query: {
    page?: number;
    limit?: number;
  } = {},
) => {
  return (await serverApi()).backend.organizations.list(query);
};
