import { COUPONS } from '@mitdrone/data';
import { z } from 'zod';

import { getDb, nextId } from '../db';
import { ApiError, created, notFound, readBody, requireUser, requireVendor, route } from '../http';
import { isCustomer, publicOrder, sortNewest } from '../lib';

import type { Address, Money, Order, PaymentStatus } from '@mitdrone/types';

const passthrough = z.object({}).passthrough();

/* ------------------------------------------------------------------ health */

export const healthHandlers = [
  route('get', '/health/live', () => ({ status: 'ok', service: 'mitdrone-backend' }), ''),
  route('get', '/health/ready', () => ({ status: 'ok', service: 'mitdrone-backend' }), ''),
];

/* ------------------------------------------------------- organizations */

const vendorApplicationDrafts = new WeakMap<
  ReturnType<typeof getDb>,
  Map<string, { details: Record<string, unknown>; step: number; version: number }>
>();
const submittedVendorApplications = new WeakMap<
  ReturnType<typeof getDb>,
  Map<string, Record<string, unknown>>
>();

export const organizationHandlers = [
  route('get', '/organizations/:vendorId/listing-commission', (ctx) => {
    requireVendor(ctx);
    return { rateBasisPoints: Math.round(getDb().settings.defaultCommissionRate * 10000) };
  }),
  route('get', '/organizations', ({ url }) => {
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const orgs = getDb().vendors.map((o) => ({
      id: o.id,
      name: o.name,
      slug: o.slug,
      businessType: o.type.toUpperCase().replace('_', '_'),
      status: o.status.toUpperCase().replace('APPROVED', 'ACTIVE'),
      description: o.description,
      logoUrl: o.logoUrl,
      bannerUrl: o.bannerUrl,
      email: o.email,
      phone: o.phone,
      website: o.website,
      city: o.city,
      state: o.state,
      country: o.country,
      verified: o.verified,
      rating: o.rating,
      reviewCount: o.reviewCount,
      productCount: o.productCount,
      ownerId: o.ownerId,
      shipping: o.shipping,
      returnPolicy: o.returnPolicy,
      kycStatus: o.kycStatus,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
    }));
    const start = (page - 1) * limit;
    return {
      organizations: orgs.slice(start, start + limit),
      meta: { page, limit, total: orgs.length, totalPages: Math.ceil(orgs.length / limit) },
    };
  }),

  route('get', '/organizations/vendor-application', ({ request }) => {
    const user = requireUser(request);
    return {
      draft: vendorApplicationDrafts.get(getDb())?.get(user.id) ?? null,
      application: submittedVendorApplications.get(getDb())?.get(user.id) ?? null,
    };
  }),

  route('get', '/organizations/:id', ({ params }) => {
    const org = getDb().vendors.find((o) => o.id === params.id);
    if (!org) throw notFound('Organization');
    return {
      id: org.id,
      name: org.name,
      slug: org.slug,
      businessType: org.type.toUpperCase().replace('_', '_'),
      status: org.status.toUpperCase().replace('APPROVED', 'ACTIVE'),
      description: org.description,
      logoUrl: org.logoUrl,
      bannerUrl: org.bannerUrl,
      email: org.email,
      phone: org.phone,
      website: org.website,
      city: org.city,
      state: org.state,
      country: org.country,
      verified: org.verified,
      rating: org.rating,
      reviewCount: org.reviewCount,
      productCount: org.productCount,
      ownerId: org.ownerId,
      shipping: org.shipping,
      returnPolicy: org.returnPolicy,
      kycStatus: org.kycStatus,
      createdAt: org.createdAt,
      updatedAt: org.updatedAt,
    };
  }),

  route('put', '/organizations/vendor-application', async ({ request }) => {
    const user = requireUser(request);
    const input = await readBody(
      request,
      z.object({
        details: passthrough,
        step: z.number().int().min(0).max(3),
        version: z.number().int().min(0),
      }),
    );
    const db = getDb();
    const drafts = vendorApplicationDrafts.get(db) ?? new Map();
    if ((drafts.get(user.id)?.version ?? 0) !== input.version) {
      throw new ApiError(409, 'conflict', 'Your application draft changed. Reload and try again.');
    }
    const draft = { ...input, version: input.version + 1 };
    drafts.set(user.id, draft);
    vendorApplicationDrafts.set(db, drafts);
    return draft;
  }),

  route('post', '/organizations/applications', async ({ request }) => {
    const input = await readBody(request, passthrough);
    if (typeof input.draftVersion !== 'number') {
      return { id: `org_${Date.now()}`, status: 'pending_review' };
    }
    const user = requireUser(request);
    const db = getDb();
    const drafts = vendorApplicationDrafts.get(db);
    if (drafts?.get(user.id)?.version !== input.draftVersion) {
      throw new ApiError(409, 'conflict', 'Your application draft changed. Reload and try again.');
    }
    const application = {
      id: nextId('org'),
      status: 'PENDING',
      version: 1,
      application: { details: input },
    };
    const applications = submittedVendorApplications.get(db) ?? new Map();
    applications.set(user.id, application);
    submittedVendorApplications.set(db, applications);
    drafts.delete(user.id);
    return application;
  }),

  route('post', '/organizations/service-provider-applications', async ({ request }) => {
    await readBody(request, passthrough);
    return { id: `sp_${Date.now()}`, status: 'pending_review' };
  }),

  route('patch', '/organizations/:id/application', async ({ params, request }) => {
    await readBody(request, passthrough);
    return { id: params.id, status: 'resubmitted' };
  }),

  route('patch', '/organizations/:id/service-provider-application', async ({ params, request }) => {
    await readBody(request, passthrough);
    return { id: params.id, status: 'resubmitted' };
  }),

  route('post', '/organizations/:id/memberships', async ({ request }) => {
    await readBody(request, passthrough);
    return { id: `member_${Date.now()}` };
  }),

  route('delete', '/organizations/:id/memberships/:userId', () => {
    return undefined;
  }),
];

/* ------------------------------------------------------ admin org review */

export const orgReviewHandlers = [
  route('get', '/admin/organizations', ({ url }) => {
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const orgs = getDb().vendors.filter((o) => o.status === 'pending_review');
    const start = (page - 1) * limit;
    return {
      data: orgs.slice(start, start + limit),
      meta: {
        page,
        pageSize: limit,
        total: orgs.length,
        totalPages: Math.ceil(orgs.length / limit),
      },
    };
  }),

  route('post', '/admin/organizations/:id/review', async ({ params, request }) => {
    await readBody(request, passthrough);
    return { id: params.id, status: 'reviewed' };
  }),

  route('post', '/admin/organizations/:id/suspend', async ({ params, request }) => {
    await readBody(request, passthrough);
    return { id: params.id, status: 'suspended' };
  }),
];

/* ------------------------------------------------------------ catalog */

export const catalogBackendHandlers = [
  route('get', '/catalog/offers', ({ url }) => {
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const mode = url.searchParams.get('mode') as 'SALE' | 'RENTAL' | null;
    const vendorSlug = url.searchParams.get('vendorSlug');
    const category = url.searchParams.get('category');
    const categoryId = getDb().categories.find((c) => c.slug === category || c.id === category)?.id;
    const vendorId = vendorSlug
      ? getDb().vendors.find((vendor) => vendor.slug === vendorSlug || vendor.id === vendorSlug)?.id
      : undefined;
    const offers = getDb()
      .products.filter(
        (p) =>
          p.status === 'active' &&
          (!vendorSlug || p.vendorId === vendorId) &&
          (!category || (categoryId !== undefined && p.categoryIds.includes(categoryId))),
      )
      .filter(
        (p) =>
          !mode ||
          (mode === 'SALE' && p.listingType === 'sale') ||
          (mode === 'RENTAL' && p.listingType === 'rent'),
      )
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        organizationId: p.vendorId,
        vendorSlug: getDb().vendors.find((vendor) => vendor.id === p.vendorId)?.slug,
        productId: p.id,
        mode: p.listingType === 'rent' ? 'RENTAL' : 'SALE',
        amountMinor: String(Math.round(p.price.amount * 100)),
        currency: p.price.currency,
        title: p.title,
        description: p.description,
        shortDescription: p.shortDescription,
        kind: p.kind.toUpperCase(),
        condition: p.condition.toUpperCase(),
        status: 'PUBLISHED',
        brand: p.brand,
        categoryIds: p.categoryIds,
        images: p.images,
        compareAtPrice: p.compareAtPrice,
        rental: p.rental,
        variants: p.variants,
        inventory: p.inventory,
        specs: p.specs,
        tags: p.tags,
        rating: p.rating,
        reviewCount: p.reviewCount,
        salesCount: p.salesCount,
        featured: p.featured,
        dealEndsAt: p.dealEndsAt,
        moderationNote: p.moderationNote,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      }));
    const start = (page - 1) * limit;
    return {
      offers: offers.slice(start, start + limit),
      meta: { page, limit, total: offers.length, totalPages: Math.ceil(offers.length / limit) },
    };
  }),

  route('get', '/catalog/offers/:offerId/availability', ({ params }) => {
    return { offerId: params.offerId, available: true, slots: [] };
  }),

  route('get', '/catalog/products', ({ url }) => {
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const products = getDb().products.map((p) => ({
      id: p.id,
      name: p.title,
      title: p.title,
      slug: p.slug,
      category: getDb().categories.find((category) => category.id === p.categoryIds[0]),
    }));
    const start = (page - 1) * limit;
    return {
      products: products.slice(start, start + limit),
      meta: { page, limit, total: products.length, totalPages: Math.ceil(products.length / limit) },
    };
  }),
];

/* ------------------------------------------------------- vendor offers */

export const vendorOfferHandlers = [
  route('get', '/organizations/:organizationId/offers', ({ params, url }) => {
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const offers = getDb()
      .products.filter((p) => p.vendorId === params.organizationId)
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        organizationId: p.vendorId,
        productId: p.id,
        mode: p.listingType === 'rent' ? 'RENTAL' : 'SALE',
        amountMinor: String(Math.round(p.price.amount * 100)),
        currency: p.price.currency,
        title: p.title,
        description: p.description,
        shortDescription: p.shortDescription,
        kind: p.kind.toUpperCase(),
        condition: p.condition.toUpperCase(),
        status: 'PUBLISHED',
        brand: p.brand,
        categoryIds: p.categoryIds,
        images: p.images,
        compareAtPrice: p.compareAtPrice,
        rental: p.rental,
        variants: p.variants,
        inventory: p.inventory,
        specs: p.specs,
        tags: p.tags,
        rating: p.rating,
        reviewCount: p.reviewCount,
        salesCount: p.salesCount,
        featured: p.featured,
        dealEndsAt: p.dealEndsAt,
        moderationNote: p.moderationNote,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      }));
    const start = (page - 1) * limit;
    return {
      offers: offers.slice(start, start + limit),
      meta: { page, limit, total: offers.length, totalPages: Math.ceil(offers.length / limit) },
    };
  }),

  route('post', '/organizations/:organizationId/offers', async ({ request }) => {
    await readBody(request, passthrough);
    return { id: `offer_${Date.now()}`, status: 'DRAFT' };
  }),

  route('patch', '/organizations/:organizationId/offers/:id', async ({ params, request }) => {
    await readBody(request, passthrough);
    return { id: params.id, organizationId: params.organizationId, status: 'UPDATED' };
  }),

  route('post', '/organizations/:organizationId/offers/:id/submit', async ({ params, request }) => {
    await readBody(request, passthrough);
    return { id: params.id, organizationId: params.organizationId, status: 'SUBMITTED' };
  }),

  route(
    'post',
    '/organizations/:organizationId/offers/:id/archive',
    async ({ params, request }) => {
      await readBody(request, passthrough);
      return { id: params.id, organizationId: params.organizationId, status: 'ARCHIVED' };
    },
  ),
];

/* ------------------------------------------------------ staff catalog */

export const staffCatalogHandlers = [
  route('post', '/admin/products', async ({ request }) => {
    await readBody(request, passthrough);
    return { id: `product_${Date.now()}`, status: 'pending_review' };
  }),

  route('get', '/admin/offers', ({ url }) => {
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const offers = getDb().products.map((p) => ({
      id: p.id,
      organizationId: p.vendorId,
      productId: p.id,
      status: p.status.toUpperCase(),
      createdAt: p.createdAt,
    }));
    const start = (page - 1) * limit;
    return {
      offers: offers.slice(start, start + limit),
      meta: { page, limit, total: offers.length, totalPages: Math.ceil(offers.length / limit) },
    };
  }),

  route('post', '/admin/offers/:id/review', async ({ params, request }) => {
    await readBody(request, passthrough);
    return { id: params.id, status: 'reviewed' };
  }),

  route('get', '/staff/offers/:offerId/checkout-terms', ({ params }) => {
    return {
      offerId: params.offerId,
      enabled: true,
      expectedOfferVersion: 1,
      expectedVersion: 1,
      taxBasisPoints: 0,
      taxRounding: 'HALF_UP',
      deliveryFeeMinor: '0',
      depositMinor: '0',
      rentalRounding: 'WHOLE_UNITS_ONLY',
      approvalReference: '',
    };
  }),

  route('put', '/staff/offers/:offerId/checkout-terms', async ({ params, request }) => {
    await readBody(request, passthrough);
    return { offerId: params.offerId, updated: true };
  }),
];

/* ------------------------------------------------------------- inventory */

export const inventoryHandlers = [
  route('get', '/organizations/:organizationId/offers/:offerId/stock', ({ params }) => {
    return {
      organizationId: params.organizationId,
      offerId: params.offerId,
      kind: 'QUANTITY',
      onHand: 100,
      reserved: 0,
      available: 100,
    };
  }),

  route('post', '/organizations/:organizationId/offers/:offerId/stock', async ({ request }) => {
    await readBody(request, passthrough);
    return { id: `stock_${Date.now()}`, organizationId: '', offerId: '' };
  }),

  route(
    'post',
    '/organizations/:organizationId/offers/:offerId/stock/adjustments',
    async ({ params, request }) => {
      await readBody(request, passthrough);
      return { organizationId: params.organizationId, offerId: params.offerId, adjusted: true };
    },
  ),

  route('get', '/organizations/:organizationId/offers/:offerId/rental-terms', ({ params }) => {
    return {
      organizationId: params.organizationId,
      offerId: params.offerId,
      preparationMinutes: 60,
      returnBufferMinutes: 120,
      minimumDurationMinutes: 60,
      maximumDurationMinutes: 525600,
      expectedVersion: 1,
    };
  }),

  route(
    'put',
    '/organizations/:organizationId/offers/:offerId/rental-terms',
    async ({ params, request }) => {
      await readBody(request, passthrough);
      return { organizationId: params.organizationId, offerId: params.offerId, updated: true };
    },
  ),

  route('post', '/organizations/:organizationId/assets', async ({ request }) => {
    await readBody(request, passthrough);
    return { id: `asset_${Date.now()}`, organizationId: '' };
  }),

  route('get', '/organizations/:organizationId/assets', ({ params, url }) => {
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const assets = getDb()
      .products.filter((p) => p.vendorId === params.organizationId)
      .map((p) => ({
        id: p.id,
        organizationId: p.vendorId,
        productId: p.id,
        serialNumber: p.inventory.sku,
        status: p.status.toUpperCase(),
        createdAt: p.createdAt,
      }));
    const start = (page - 1) * limit;
    return {
      assets: assets.slice(start, start + limit),
      meta: { page, limit, total: assets.length, totalPages: Math.ceil(assets.length / limit) },
    };
  }),

  route('patch', '/organizations/:organizationId/assets/:id', async ({ params, request }) => {
    await readBody(request, passthrough);
    return { id: params.id, organizationId: params.organizationId, updated: true };
  }),

  route('post', '/organizations/:organizationId/assets/:id/blocks', async ({ params, request }) => {
    await readBody(request, passthrough);
    return { id: `block_${Date.now()}`, assetId: params.id, status: 'blocked' };
  }),

  route('delete', '/organizations/:organizationId/assets/:id/blocks/:blockId', ({ params }) => {
    return { assetId: params.id, blockId: params.blockId, released: true };
  }),

  route('get', '/organizations/:organizationId/assets/:id/calendar', ({ params, url }) => {
    return {
      assetId: params.id,
      startsAt: url.searchParams.get('startsAt'),
      endsAt: url.searchParams.get('endsAt'),
      slots: [],
    };
  }),
];

const createHoldSchema = z.object({
  offerId: z.string(),
  expectedOfferVersion: z.number().optional(),
  quantity: z.number().int().min(1).max(50),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  expectedTermsVersion: z.number().optional(),
  couponCode: z.string().optional(),
});

interface HeldReservationItem {
  id: string;
  productId: string;
  vendorId: string;
  title: string;
  slug: string;
  imageUrl?: string;
  unitPrice: Money;
  quantity: number;
  maxQuantity: number;
}

interface HeldReservation {
  id: string;
  status: string;
  items: HeldReservationItem[];
  subtotalMinor: string;
  shippingMinor: string;
  taxMinor: string;
  discountMinor: string;
  totalMinor: string;
  currency: string;
  couponCode?: string;
}

/** Reservations created via POST /reservations, keyed by id, until ordered or released. */
const heldReservations = new Map<string, HeldReservation>();

/* -------------------------------------------------------- reservations */

export const reservationHandlers = [
  route('get', '/reservations', ({ url }) => {
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const reservations = [...heldReservations.values()];
    const start = (page - 1) * limit;
    return {
      reservations: reservations.slice(start, start + limit),
      meta: {
        page,
        limit,
        total: reservations.length,
        totalPages: Math.ceil(reservations.length / limit),
      },
    };
  }),

  route('post', '/reservations', async ({ request }) => {
    const body = await readBody(request, createHoldSchema);
    const db = getDb();

    // Find the product/offer
    const product = db.products.find((p) => p.id === body.offerId && p.status === 'active');
    if (!product) throw notFound('Product');

    const stock = product.inventory.quantity;
    if (body.quantity > stock) {
      throw new ApiError(409, 'insufficient_stock', `Only ${stock} left of ${product.title}`, {
        items: [`${product.title}: only ${stock} in stock`],
      });
    }

    const currency = 'NGN' as const;
    const unitPrice = product.price;
    const subtotal = unitPrice.amount * body.quantity;

    // Calculate shipping
    const vendor = db.vendors.find((v) => v.id === product.vendorId);
    const free = vendor?.shipping.freeShippingThreshold;
    let shipping = 0;
    if (!free || subtotal < free.amount) {
      shipping = vendor?.shipping.flatRate?.amount ?? db.settings.shippingFlatRate.amount;
    }

    // Calculate coupon discount
    const coupon = body.couponCode ? COUPONS[body.couponCode.toUpperCase()] : undefined;
    if (body.couponCode && !coupon) {
      throw new ApiError(422, 'invalid_coupon', 'That coupon code is not valid');
    }
    const discount = coupon ? Math.round((subtotal * coupon.percent) / 100) : 0;

    // Calculate tax
    const tax = Math.round(subtotal * db.settings.taxRate);

    const total = subtotal + shipping + tax - discount;
    const m = (amount: number) => ({ amount, currency });
    const reservation: HeldReservation = {
      id: nextId('res'),
      status: 'held',
      items: [
        {
          id: `ci_${product.id}_base`,
          productId: product.id,
          vendorId: product.vendorId,
          title: product.title,
          slug: product.slug,
          imageUrl: product.images[0]?.url,
          unitPrice: m(unitPrice.amount),
          quantity: body.quantity,
          maxQuantity: stock,
        },
      ],
      subtotalMinor: (subtotal * 100).toString(),
      shippingMinor: (shipping * 100).toString(),
      taxMinor: (tax * 100).toString(),
      discountMinor: (discount * 100).toString(),
      totalMinor: (total * 100).toString(),
      currency,
      couponCode: body.couponCode?.toUpperCase(),
    };
    heldReservations.set(reservation.id, reservation);
    return reservation;
  }),

  route('get', '/reservations/:id', ({ params }) => {
    return heldReservations.get(params.id ?? '') ?? { id: params.id, status: 'held' };
  }),

  route('post', '/reservations/:id/release', ({ params }) => {
    const reservation = heldReservations.get(params.id ?? '');
    if (reservation) reservation.status = 'released';
    return { id: params.id, status: 'released' };
  }),

  route('get', '/reservations/:id/checkout', ({ params }) => {
    const reservation = heldReservations.get(params.id ?? '');
    if (!reservation) {
      return { reservationId: params.id, totalMinor: '0', currency: 'NGN' };
    }
    return {
      reservationId: params.id,
      subtotalMinor: reservation.subtotalMinor,
      shippingMinor: reservation.shippingMinor,
      taxMinor: reservation.taxMinor,
      discountMinor: reservation.discountMinor,
      totalMinor: reservation.totalMinor,
      currency: reservation.currency,
    };
  }),
];

/* ------------------------------------------------------------- orders */

const createOrderSchema = z.object({
  reservationId: z.string(),
  expectedCheckoutTermsVersion: z.number().optional(),
  expectedTotalMinor: z.string(),
  currency: z.string().default('NGN'),
});

/** Builds and persists a full frontend Order from a held reservation (mock behaviour). */
function orderFromReservation(
  user: ReturnType<typeof requireUser>,
  reservation: HeldReservation,
): Order {
  const db = getDb();
  const now = new Date().toISOString();
  const orderId = nextId('ord');
  const paymentId = nextId('pay');
  const currency = 'NGN' as const;
  const money = (minor: string): Money => ({ amount: Number(minor) / 100, currency });
  const items = reservation.items.map((i, k) => {
    const product = db.products.find((p) => p.id === i.productId);
    return {
      id: `oi_${orderId}_${k + 1}`,
      productId: i.productId,
      vendorId: i.vendorId,
      title: i.title,
      ...(i.imageUrl ? { imageUrl: i.imageUrl } : {}),
      sku: product?.inventory.sku ?? '',
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      total: { amount: i.unitPrice.amount * i.quantity, currency },
    };
  });
  const vendorIds = [...new Set(items.map((i) => i.vendorId))];
  const commission = items.reduce((sum, i) => {
    const rate = db.settings.defaultCommissionRate;
    return sum + Math.round(i.unitPrice.amount * i.quantity * rate);
  }, 0);
  const savedAddress = isCustomer(user)
    ? (user.addresses.find((a) => a.isDefault) ?? user.addresses[0])
    : undefined;
  const shippingAddress: Address = savedAddress ?? {
    id: nextId('addr'),
    fullName: user.name,
    phone: user.phone ?? '',
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'NG',
    isDefault: false,
  };
  const order: Order = {
    id: orderId,
    number: `MD-${1000 + db.orders.length}`,
    customerId: user.id,
    customerName: user.name,
    customerEmail: user.email,
    vendorIds,
    items,
    status: 'paid',
    shippingAddress,
    subtotal: money(reservation.subtotalMinor),
    shipping: money(reservation.shippingMinor),
    tax: money(reservation.taxMinor),
    discount: money(reservation.discountMinor),
    total: money(reservation.totalMinor),
    commission: { amount: commission, currency },
    paymentId,
    timeline: [
      { status: 'pending', at: now },
      { status: 'paid', at: now },
    ],
    createdAt: now,
    updatedAt: now,
  };
  for (const item of reservation.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (product) {
      product.inventory.quantity -= item.quantity;
      product.salesCount += item.quantity;
    }
  }
  db.orders.unshift(order);
  db.payments.unshift({
    id: paymentId,
    orderId,
    amount: order.total,
    status: 'succeeded',
    method: 'card',
    last4: '4242',
    brand: 'visa',
    providerReference: reservation.id,
    createdAt: now,
    updatedAt: now,
  });
  for (const vendorId of vendorIds) {
    const owner = db.vendors.find((v) => v.id === vendorId)?.ownerId;
    if (owner) {
      db.notifications.unshift({
        id: nextId('ntf'),
        userId: owner,
        type: 'order',
        title: 'New order received',
        body: `Order ${order.number} needs processing.`,
        href: '/orders',
        read: false,
        createdAt: now,
      });
    }
  }
  heldReservations.delete(reservation.id);
  return order;
}

export const orderHandlers = [
  route('get', '/orders', ({ url, request }) => {
    const user = requireUser(request);
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const orders = sortNewest(getDb().orders.filter((o) => o.customerId === user.id));
    const start = (page - 1) * limit;
    return {
      orders: orders.slice(start, start + limit).map(publicOrder),
      meta: { page, limit, total: orders.length, totalPages: Math.ceil(orders.length / limit) },
    };
  }),

  route('post', '/orders', async ({ request }) => {
    const user = requireUser(request);
    const body = await readBody(request, createOrderSchema);
    const reservation = heldReservations.get(body.reservationId);
    if (!reservation) throw notFound('Reservation');
    if (reservation.status === 'released') {
      throw new ApiError(409, 'reservation_released', 'This reservation was released');
    }
    if (String(body.expectedTotalMinor) !== String(reservation.totalMinor)) {
      throw new ApiError(
        409,
        'total_mismatch',
        `Expected total ${reservation.totalMinor} does not match reservation total`,
      );
    }
    return created(publicOrder(orderFromReservation(user, reservation)));
  }),

  route('get', '/orders/:id', ({ params, request }) => {
    const user = requireUser(request);
    const order = getDb().orders.find((o) => o.id === params.id && o.customerId === user.id);
    if (!order) throw notFound('Order');
    return publicOrder(order);
  }),

  route('post', '/orders/:id/cancel', ({ params, request }) => {
    requireUser(request);
    return { id: params.id, status: 'cancelled' };
  }),

  route('post', '/orders/:id/payment', ({ params, request }) => {
    const user = requireUser(request);
    const order = getDb().orders.find((o) => o.id === params.id && o.customerId === user.id);
    if (!order) throw notFound('Order');
    const payment = getDb().payments.find((p) => p.orderId === order.id);
    const reference = payment?.providerReference ?? nextId('ref');
    return {
      orderId: order.id,
      reference,
      authorizationUrl: `https://checkout.paystack.example/${reference}`,
      accessCode: `mock-${reference}`,
      amountMinor: String(Math.round(order.total.amount * 100)),
      currency: order.total.currency,
      status: 'PENDING' as const,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    };
  }),

  route('post', '/orders/:id/payment/verify', ({ params, request }) => {
    const user = requireUser(request);
    const order = getDb().orders.find((o) => o.id === params.id && o.customerId === user.id);
    if (!order) throw notFound('Order');
    return paymentStatusFor(order);
  }),

  route('get', '/orders/:id/payment', ({ params, request }) => {
    const user = requireUser(request);
    const order = getDb().orders.find((o) => o.id === params.id && o.customerId === user.id);
    if (!order) throw notFound('Order');
    return paymentStatusFor(order);
  }),

  route('get', '/staff/payments/reviews', ({ request }) => {
    requireUser(request);
    const db = getDb();
    const reviews = db.payments
      .filter((p) => p.status === ('pending_review' as unknown as PaymentStatus))
      .map((p) => {
        const order = db.orders.find((o) => o.id === p.orderId);
        const vendorName = order?.vendorIds
          ? (db.vendors.find((v) => order.vendorIds.includes(v.id))?.name ?? 'Unknown')
          : 'Unknown';
        return {
          id: p.id,
          orderId: p.orderId,
          vendorName,
          amount: p.amount,
          status: 'pending_review',
          createdAt: p.createdAt,
          reviewReason: null,
        };
      });
    return { reviews, total: reviews.length };
  }),
];

/** Mock Paystack payment status payload (backend response shape is undocumented). */
function paymentStatusFor(order: Order) {
  const payment = getDb().payments.find((p) => p.orderId === order.id);
  const now = new Date().toISOString();
  return {
    orderId: order.id,
    reference: payment?.providerReference ?? order.id,
    provider: 'paystack',
    status: payment?.status === 'succeeded' ? ('SUCCEEDED' as const) : ('PENDING' as const),
    amountMinor: String(Math.round(order.total.amount * 100)),
    currency: order.total.currency,
    paidAt: payment?.status === 'succeeded' ? (payment.createdAt ?? now) : null,
    verifiedAt: now,
    reviewReason: null,
  };
}

interface StoredFile {
  id: string;
  purpose: string;
  resourceId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  status: string;
  publicUrl: string;
}

/** Uploaded files (R2 simulation), keyed by id until deleted. */
const storedFiles = new Map<string, StoredFile>();

const createUploadMockSchema = z.object({
  purpose: z.enum(['PRODUCT_IMAGE', 'OFFER_IMAGE', 'ORGANIZATION_DOCUMENT']),
  // Mock resource ids are not UUIDs, so presence is checked instead of format.
  resourceId: z.string().min(1),
  fileName: z.string().min(1).max(200),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  sizeBytes: z.number().int().min(1).max(10485760),
});

export const fileHandlers = [
  route('post', '/files/uploads', async ({ request }) => {
    requireUser(request);
    const body = await readBody(request, createUploadMockSchema);
    const id = nextId('file');
    const extMatch = /\.([a-z0-9]+)$/i.exec(body.fileName);
    const ext = extMatch?.[1]?.toLowerCase();
    const publicUrl = `https://images.mitdrone.example/files/${id}${ext ? `.${ext}` : ''}`;
    const file: StoredFile = {
      id,
      purpose: body.purpose,
      resourceId: body.resourceId,
      fileName: body.fileName,
      contentType: body.contentType,
      sizeBytes: body.sizeBytes,
      status: 'pending',
      publicUrl,
    };
    storedFiles.set(id, file);
    return {
      ...file,
      uploadUrl: `https://storage.mitdrone.example/files/${id}/content`,
      upload: {
        url: `https://storage.mitdrone.example/files/${id}/content`,
        headers: { 'Content-Type': body.contentType },
      },
      file: { ...file, url: publicUrl },
    };
  }),

  // Presigned PUTs go directly to object storage, outside the API prefix.
  route(
    'put',
    '/files/:id/content',
    ({ params }) => {
      const file = storedFiles.get(params.id ?? '');
      if (!file) throw notFound('File');
      file.status = 'uploaded';
      return { ok: true };
    },
    '',
  ),

  route('post', '/files/:id/complete', ({ params, request }) => {
    requireUser(request);
    const file = storedFiles.get(params.id ?? '');
    if (!file) throw notFound('File');
    file.status = 'complete';
    return { ...file, url: file.publicUrl, file: { ...file, url: file.publicUrl } };
  }),

  route('get', '/files', ({ url, request }) => {
    requireUser(request);
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const purpose = url.searchParams.get('purpose');
    const resourceId = url.searchParams.get('resourceId');
    const files = [...storedFiles.values()].filter(
      (f) => (!purpose || f.purpose === purpose) && (!resourceId || f.resourceId === resourceId),
    );
    const start = (page - 1) * limit;
    return {
      files: files.slice(start, start + limit),
      meta: { page, limit, total: files.length, totalPages: Math.ceil(files.length / limit) },
    };
  }),

  route('get', '/files/:id/download', ({ params, request }) => {
    requireUser(request);
    const file = storedFiles.get(params.id ?? '');
    if (!file) throw notFound('File');
    return { url: file.publicUrl, expiresAt: new Date(Date.now() + 3600_000).toISOString() };
  }),

  route('delete', '/files/:id', ({ params, request }) => {
    requireUser(request);
    storedFiles.delete(params.id ?? '');
    return { id: params.id, deleted: true };
  }),

  route('get', '/catalog/offers/:id/images', ({ params }) => {
    const product = getDb().products.find((p) => p.id === params.id || p.slug === params.id);
    if (!product) throw notFound('Offer');
    return { images: product.images };
  }),

  route('get', '/catalog/products/:id/images', ({ params }) => {
    const product = getDb().products.find((p) => p.id === params.id || p.slug === params.id);
    if (!product) throw notFound('Product');
    return { images: product.images };
  }),
];

/** All backend-native mock handlers, for registration in the MSW handler list. */
export const backendHandlers = [
  ...healthHandlers,
  ...organizationHandlers,
  ...orgReviewHandlers,
  ...catalogBackendHandlers,
  ...vendorOfferHandlers,
  ...staffCatalogHandlers,
  ...inventoryHandlers,
  ...reservationHandlers,
  ...orderHandlers,
  ...fileHandlers,
];
