import {
  type Product,
  type Vendor,
  type PublicVendor,
  type Order,
  type Money,
  type Paginated,
  type ConfirmCheckoutRequest,
} from '@mitdrone/types';

/**
 * Transform backend Offer to frontend Product view model.
 * Backend uses offers with mode SALE/RENTAL; frontend uses Product with listingType sale/rent.
 */
export function transformOfferToProduct(offer: Record<string, unknown>): Product {
  const mode = offer.mode as 'SALE' | 'RENTAL';
  const listingType = mode === 'SALE' ? 'sale' : 'rent';
  const amountMinor = offer.amountMinor as string | null | undefined;
  const product = offer.product as
    | {
        name?: string;
        slug?: string;
        categoryId?: string;
        category?: { group: string };
      }
    | undefined;
  const group = product?.category?.group;
  const kind =
    group === 'accessories' ? 'accessory' : group === 'equipment' ? 'equipment' : 'drone';
  const currency = (offer.currency as string) ?? 'NGN';
  const price: Money = {
    amount: amountMinor ? Number(amountMinor) / (product ? 1 : 100) : 0,
    currency: currency as Money['currency'],
  };

  return {
    id: offer.id as string,
    slug: (offer.slug ?? offer.id) as string,
    title: (offer.title ?? product?.name ?? 'Marketplace item') as string,
    description: (offer.description ?? '') as string,
    shortDescription: (offer.shortDescription ?? '') as string,
    kind: (offer.kind as Product['kind']) ?? kind,
    listingType,
    condition: (offer.condition as Product['condition']) ?? 'new',
    status: mapOfferStatusToProductStatus(String(offer.status ?? 'PUBLISHED')),
    vendorId: (offer.organizationId ?? offer.vendorSlug ?? '') as string,
    manufacturerId: offer.manufacturerId as string | undefined,
    brand: (offer.brand ?? '') as string,
    categoryIds: product?.categoryId
      ? [product.categoryId]
      : ((offer.categoryIds as string[]) ?? []),
    images: (offer.images as Product['images']) ?? [],
    price,
    compareAtPrice: offer.compareAtPrice as Product['compareAtPrice'],
    ...(amountMinor === null ? { priceOnRequest: true } : {}),
    ...(mode === 'RENTAL' && ['HOUR', 'DAY', 'WEEK'].includes(String(offer.rateUnit))
      ? { rentalUnit: String(offer.rateUnit).toLowerCase() as 'hour' | 'day' | 'week' }
      : {}),
    rental: offer.rental as Product['rental'],
    variants: (offer.variants as Product['variants']) ?? [],
    inventory: (offer.inventory as Product['inventory']) ?? {
      sku: '',
      quantity: 0,
      lowStockThreshold: 0,
      trackInventory: true,
      allowBackorder: false,
    },
    specs: (offer.specs as Product['specs']) ?? {},
    tags: (offer.tags as string[]) ?? [],
    rating: (offer.rating as number) ?? 0,
    reviewCount: (offer.reviewCount as number) ?? 0,
    salesCount: (offer.salesCount as number) ?? 0,
    featured: (offer.featured as boolean) ?? false,
    dealEndsAt: offer.dealEndsAt as string | undefined,
    moderationNote: offer.moderationNote as string | undefined,
    vendor: offer.vendor as Product['vendor'],
    createdAt: offer.createdAt as string,
    updatedAt: offer.updatedAt as string,
  };
}

function mapOfferStatusToProductStatus(status: string): Product['status'] {
  switch (status) {
    case 'DRAFT':
      return 'draft';
    case 'SUBMITTED':
    case 'PENDING_REVIEW':
      return 'pending_review';
    case 'PUBLISHED':
      return 'active';
    case 'REJECTED':
      return 'flagged';
    case 'ARCHIVED':
      return 'archived';
    default:
      return 'draft';
  }
}

/**
 * Transform backend Organization to frontend Vendor view model.
 */
export function transformOrganizationToVendor(org: Record<string, unknown>): PublicVendor {
  return {
    id: org.id as string,
    slug: org.slug as string,
    name: org.name as string,
    type:
      (org.type as Vendor['type'] | undefined) ??
      mapBusinessTypeToVendorType(org.businessType as string),
    status: mapOrgStatusToVendorStatus(String(org.status).toUpperCase()),
    description: org.description as string,
    logoUrl: org.logoUrl as string | undefined,
    bannerUrl: org.bannerUrl as string | undefined,
    email: org.email as string,
    phone: org.phone as string,
    website: org.website as string | undefined,
    city: org.city as string,
    state: org.state as string,
    country: org.country as string,
    verified: (org.verified as boolean) ?? false,
    rating: (org.rating as number) ?? 0,
    reviewCount: (org.reviewCount as number) ?? 0,
    productCount: (org.productCount as number) ?? 0,
    ownerId: org.ownerId as string,
    shipping: org.shipping as Vendor['shipping'],
    returnPolicy: org.returnPolicy as string,
    kycStatus: org.kycStatus as Vendor['kycStatus'],
    createdAt: org.createdAt as string,
    updatedAt: org.updatedAt as string,
  };
}

function mapBusinessTypeToVendorType(businessType: string): Vendor['type'] {
  switch (businessType) {
    case 'INDIVIDUAL_SELLER':
      return 'individual_seller';
    case 'REGISTERED_COMPANY':
      return 'dealer';
    case 'DISTRIBUTOR':
      return 'dealer';
    case 'MANUFACTURER':
      return 'manufacturer';
    default:
      return 'individual_seller';
  }
}

function mapOrgStatusToVendorStatus(status: string): Vendor['status'] {
  switch (status) {
    case 'DRAFT':
    case 'PENDING_REVIEW':
      return 'pending_review';
    case 'VERIFIED':
    case 'APPROVED':
    case 'ACTIVE':
      return 'approved';
    case 'REJECTED':
      return 'rejected';
    case 'SUSPENDED':
      return 'suspended';
    default:
      return 'pending_review';
  }
}

/**
 * Transform backend Organization summary to frontend VendorSummary.
 */
export function transformOrganizationToVendorSummary(org: Record<string, unknown>) {
  return {
    id: org.id as string,
    slug: org.slug as string,
    name: org.name as string,
    type:
      (org.type as Vendor['type'] | undefined) ??
      mapBusinessTypeToVendorType(org.businessType as string),
    verified: (org.verified as boolean) ?? false,
    rating: (org.rating as number) ?? 0,
    city: org.city as string,
    state: org.state as string,
  };
}

/**
 * Transform backend Order to frontend Order view model.
 */
export function transformBackendOrderToOrder(
  backendOrder: Record<string, unknown>,
): Omit<Order, 'commission'> {
  const currency = (backendOrder.currency ?? 'NGN') as Money['currency'];
  const money = (minor: unknown): Money => ({ amount: Number(minor ?? 0), currency });
  const snapshot = backendOrder.acceptedTerms as Record<string, unknown> | undefined;
  const quantity = Number(snapshot?.quantity ?? 0);
  const items =
    (backendOrder.items as Order['items']) ??
    (snapshot
      ? [
          {
            id: String(backendOrder.offerId),
            productId: String(backendOrder.offerId),
            vendorId: String(backendOrder.organizationId ?? ''),
            title: String(snapshot.productName ?? 'Marketplace item'),
            sku: '',
            quantity,
            unitPrice: money(snapshot.unitAmountMinor),
            total: money(backendOrder.subtotalMinor),
          },
        ]
      : []);
  const status = String(backendOrder.status).toLowerCase();

  const vendorIds = [...new Set(items.map((i) => i.vendorId))];

  return {
    id: backendOrder.id as string,
    number: (backendOrder.number ?? backendOrder.id) as string,
    customerId: backendOrder.customerId as string,
    customerName: backendOrder.customerName as string,
    customerEmail: backendOrder.customerEmail as string,
    vendorIds,
    items,
    status: (status === 'pending_payment'
      ? 'pending'
      : status === 'expired'
        ? 'cancelled'
        : status) as Order['status'],
    shippingAddress: backendOrder.shippingAddress as Order['shippingAddress'],
    subtotal: (backendOrder.subtotal as Money | undefined) ?? money(backendOrder.subtotalMinor),
    shipping: (backendOrder.shipping as Money | undefined) ?? money(backendOrder.deliveryFeeMinor),
    tax: (backendOrder.tax as Money | undefined) ?? money(backendOrder.taxMinor),
    discount: (backendOrder.discount as Money | undefined) ?? money(backendOrder.discountMinor),
    total: (backendOrder.total as Money | undefined) ?? money(backendOrder.totalMinor),
    paymentId: backendOrder.paymentId as string,
    trackingNumber: backendOrder.trackingNumber as string | undefined,
    carrier: backendOrder.carrier as string | undefined,
    timeline: (backendOrder.timeline as Order['timeline']) ?? [],
    createdAt: backendOrder.createdAt as string,
    updatedAt: backendOrder.updatedAt as string,
  };
}

/**
 * Transform backend Reservation to frontend Cart/Quote.
 * Backend uses reservations; frontend uses cart + quote.
 */
export function transformReservationToCartQuote(
  reservation: Record<string, unknown>,
  minorUnitDivisor = 100,
) {
  const currency = (reservation.currency ?? 'NGN') as Money['currency'];
  return {
    id: reservation.id as string,
    items: (reservation.items as CartQuoteItem[]) ?? [],
    subtotal: { amount: Number(reservation.subtotalMinor ?? 0) / minorUnitDivisor, currency },
    shipping: {
      amount:
        Number(reservation.shippingMinor ?? reservation.deliveryFeeMinor ?? 0) / minorUnitDivisor,
      currency,
    },
    tax: { amount: Number(reservation.taxMinor ?? 0) / minorUnitDivisor, currency },
    discount: { amount: Number(reservation.discountMinor ?? 0) / minorUnitDivisor, currency },
    total: { amount: Number(reservation.totalMinor ?? 0) / minorUnitDivisor, currency },
    currency,
    couponCode: reservation.couponCode as string | undefined,
  };
}

export interface CartQuoteItem {
  id: string;
  productId: string;
  variantId?: string;
  vendorId: string;
  title: string;
  slug: string;
  imageUrl?: string;
  unitPrice: { amount: number; currency: 'NGN' };
  quantity: number;
  maxQuantity: number;
}

/**
 * Pagination transform: backend uses page/limit, frontend uses page/pageSize.
 * Supports multiple backend response formats:
 * - { data: [...], page, limit, total }
 * - { offers: [...], meta: { page, limit, total, totalPages } }
 * - { orders: [...], meta: { page, limit, total, totalPages } }
 * - { organizations: [...], meta: { page, limit, total, totalPages } }
 * - { reservations: [...], meta: { page, limit, total, totalPages } }
 * - { assets: [...], meta: { page, limit, total, totalPages } }
 */
export function transformBackendPagination<T>(
  backendResponse: Record<string, unknown>,
  pageSize?: number,
): Paginated<T> {
  // Handle backend format: { offers: [...], meta: { page, limit, total, totalPages } }
  if (backendResponse.offers && backendResponse.meta) {
    const offers = backendResponse.offers as T[];
    const meta = backendResponse.meta as {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    return {
      data: offers,
      meta: {
        page: meta.page,
        pageSize: meta.limit,
        total: meta.total,
        totalPages: meta.totalPages,
      },
    };
  }
  // Handle backend format: { orders: [...], meta: { page, limit, total, totalPages } }
  if (backendResponse.orders && backendResponse.meta) {
    const orders = backendResponse.orders as T[];
    const meta = backendResponse.meta as {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    return {
      data: orders,
      meta: {
        page: meta.page,
        pageSize: meta.limit,
        total: meta.total,
        totalPages: meta.totalPages,
      },
    };
  }
  // Handle backend format: { organizations: [...], meta: { page, limit, total, totalPages } }
  if (backendResponse.organizations && backendResponse.meta) {
    const orgs = backendResponse.organizations as T[];
    const meta = backendResponse.meta as {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    return {
      data: orgs,
      meta: {
        page: meta.page,
        pageSize: meta.limit,
        total: meta.total,
        totalPages: meta.totalPages,
      },
    };
  }
  // Handle backend format: { reservations: [...], meta: { page, limit, total, totalPages } }
  if (backendResponse.reservations && backendResponse.meta) {
    const reservations = backendResponse.reservations as T[];
    const meta = backendResponse.meta as {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    return {
      data: reservations,
      meta: {
        page: meta.page,
        pageSize: meta.limit,
        total: meta.total,
        totalPages: meta.totalPages,
      },
    };
  }
  // Handle backend format: { assets: [...], meta: { page, limit, total, totalPages } }
  if (backendResponse.assets && backendResponse.meta) {
    const assets = backendResponse.assets as T[];
    const meta = backendResponse.meta as {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    return {
      data: assets,
      meta: {
        page: meta.page,
        pageSize: meta.limit,
        total: meta.total,
        totalPages: meta.totalPages,
      },
    };
  }
  // Handle live backend format: { data: [...], pagination: { page, limit, hasMore } }
  // (verified against https://mitdrone.vercel.app/api/v1/catalog/offers — no total is returned,
  // so total/totalPages are lower bounds derived from hasMore.)
  if (Array.isArray(backendResponse.data) && backendResponse.pagination) {
    const data = backendResponse.data as T[];
    const pagination = backendResponse.pagination as {
      page?: number;
      limit?: number;
      hasMore?: boolean;
    };
    const page = pagination.page ?? 1;
    const limit = pagination.limit ?? pageSize ?? data.length;
    const hasMore = pagination.hasMore ?? false;
    const total =
      (backendResponse.total as number) ?? (page - 1) * limit + data.length + (hasMore ? 1 : 0);
    const totalPages = (backendResponse.totalPages as number) ?? (hasMore ? page + 1 : page);
    return { data, meta: { page, pageSize: limit, total, totalPages } };
  }
  // Handle alternative format: { data: [...], page, limit, total }
  const data = (backendResponse.data as T[]) ?? [];
  const page = (backendResponse.page as number) ?? 1;
  const limit = (backendResponse.limit as number) ?? pageSize ?? 20;
  const total = (backendResponse.total as number) ?? data.length;
  const totalPages = Math.ceil(total / limit);

  return {
    data,
    meta: { page, pageSize: limit, total, totalPages },
  };
}

/**
 * Transform backend CheckoutTerms to frontend checkout data.
 */
export function transformCheckoutTerms(terms: Record<string, unknown>) {
  return {
    enabled: terms.enabled as boolean,
    expectedOfferVersion: terms.expectedOfferVersion as number,
    expectedVersion: terms.expectedVersion as number,
    rentalRounding: terms.rentalRounding as string | null | undefined,
    taxBasisPoints: terms.taxBasisPoints as number,
    taxRounding: terms.taxRounding as string,
    deliveryFeeMinor: terms.deliveryFeeMinor as string,
    depositMinor: terms.depositMinor as string,
    approvalReference: terms.approvalReference as string,
  };
}

/**
 * Transform backend Stock to frontend Inventory.
 */
export function transformStockToInventory(stock: Record<string, unknown>) {
  return {
    kind: stock.kind as 'QUANTITY' | 'SERIALIZED',
    onHand: stock.onHand as number,
    reserved: stock.reserved as number,
    available: stock.available as number,
    version: stock.version as number,
  };
}

/**
 * Transform backend Asset to frontend Product/Asset view.
 */
export function transformAsset(asset: Record<string, unknown>) {
  return {
    id: asset.id as string,
    organizationId: asset.organizationId as string,
    productId: asset.productId as string,
    serialNumber: asset.serialNumber as string,
    conditionNote: asset.conditionNote as string,
    status: asset.status as string,
    saleOfferId: asset.saleOfferId as string | undefined,
    rentalOfferId: asset.rentalOfferId as string | undefined,
    createdAt: asset.createdAt as string,
    updatedAt: asset.updatedAt as string,
  };
}

/**
 * Transform backend Availability to frontend availability info.
 */
export function transformAvailability(availability: Record<string, unknown>) {
  return {
    offerId: availability.offerId as string,
    available: availability.available as boolean,
    slots: (availability.slots as string[]) ?? [],
  };
}

/**
 * Transform frontend CartQuoteRequest to backend CreateHoldDto.
 */
export function transformCartQuoteToCreateHold(cartQuote: {
  items: { productId: string; variantId?: string; quantity: number }[];
  startsAt?: string;
  endsAt?: string;
  couponCode?: string;
}) {
  // For now, assume single item cart for hold creation
  const item = cartQuote.items[0];
  if (!item) {
    throw new Error('Cart quote must have at least one item');
  }
  return {
    offerId: item.productId,
    expectedOfferVersion: 1,
    quantity: item.quantity,
    startsAt: cartQuote.startsAt,
    endsAt: cartQuote.endsAt,
    expectedTermsVersion: 1,
    couponCode: cartQuote.couponCode,
  };
}

/**
 * Transform frontend ConfirmCheckoutRequest to backend CreateOrderDto.
 */
export function transformConfirmCheckoutToCreateOrder(confirm: {
  reservationId: string;
  expectedTotalMinor: string;
  currency: string;
  expectedCheckoutTermsVersion?: number;
  shippingAddress?: ConfirmCheckoutRequest['shippingAddress'];
}) {
  return {
    reservationId: confirm.reservationId,
    shippingAddress: confirm.shippingAddress,
    expectedCheckoutTermsVersion: confirm.expectedCheckoutTermsVersion ?? 1,
    expectedTotalMinor: confirm.expectedTotalMinor,
    currency: confirm.currency,
  };
}
