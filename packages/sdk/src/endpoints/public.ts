import {
  backendRoutes,
  routes,
  type Address,
  type AddressInput,
  type CartQuoteRequest,
  type Category,
  type ConfirmCheckoutRequest,
  type ContentPage,
  type ContentSection,
  type CreatePaymentIntentRequest,
  type LiveChatMessage,
  type LiveSession,
  type LiveSessionStatus,
  type LiveSessionType,
  type LoginRequest,
  type RegistrationTerms,
  type Manufacturer,
  type Notification,
  type PageParams,
  type Paginated,
  type PaymentIntent,
  type Product,
  type ProductFilters,
  type ProductSort,
  type QuoteRequestInput,
  type ReferralSummary,
  type RegisterRequest,
  type VerifyEmailRequest,
  type EmailRequest,
  type ResetPasswordRequest,
  type ChangePasswordRequest,
  type Review,
  type SearchResults,
  type ServiceCategory,
  type ServiceListing,
  type ServiceQuote,
  type ServiceRequest,
  type ServiceRequestInput,
  type User,
} from '@mitdrone/types';

import { ApiClientError } from '../errors';
import {
  transformOfferToProduct,
  transformOrganizationToVendor,
  transformBackendOrderToOrder,
  transformReservationToCartQuote,
  transformBackendPagination,
  transformCartQuoteToCreateHold,
  transformConfirmCheckoutToCreateOrder,
} from '../transform';

import { backendEndpoints } from './backend';

import type { ApiClient, RequestOptions } from '../client';

export type ProductQuery = ProductFilters & PageParams & { sort?: ProductSort };

const notFoundError = (what: string) =>
  new ApiClientError({ status: 404, code: 'not_found', message: `${what} not found` });

/**
 * Fetches every page from a backend list endpoint (used when the frontend
 * filter/lookup cannot be expressed in backend query params). Stops when a
 * short page is returned or the reported last page is reached.
 */
async function fetchAllPages(
  fetchPage: (page: number) => Promise<unknown>,
  limit = 100,
): Promise<Record<string, unknown>[]> {
  const all: Record<string, unknown>[] = [];
  for (let page = 1; page <= 50; page++) {
    const response = await fetchPage(page);
    if (Array.isArray(response)) {
      all.push(...response);
      if (response.length < limit) break;
      continue;
    }
    const paginated = transformBackendPagination<Record<string, unknown>>(
      response as Record<string, unknown>,
      limit,
    );
    all.push(...paginated.data);
    if (paginated.data.length < limit) break;
    if (paginated.meta.totalPages > 0 && paginated.meta.page >= paginated.meta.totalPages) break;
  }
  return all;
}

export const publicEndpoints = (c: ApiClient) => {
  const be = backendEndpoints(c);
  return {
    auth: {
      googleAvailability: () =>
        c.request<{ enabled: boolean }>('GET', routes.auth.googleAvailability, { auth: false }),
      startGoogle: (body: {
        intent: 'login' | 'register';
        seller: boolean;
        next?: string;
        phone?: string;
        acceptedTerms?: boolean;
        termsVersion?: string;
      }) => c.request<{ url: string }>('POST', routes.auth.googleStart, { auth: false, body }),
      registrationTerms: () =>
        c.request<RegistrationTerms>('GET', routes.auth.registrationTerms, { auth: false }),
      login: (body: LoginRequest) =>
        c.request<unknown>('POST', routes.auth.login, { body, auth: false }),
      register: (body: RegisterRequest) =>
        c.request<void>('POST', routes.auth.register, { body, auth: false }),
      verifyEmail: (body: VerifyEmailRequest) =>
        c.request<void>('POST', routes.auth.verifyEmail, { body, auth: false }),
      resendVerification: (body: EmailRequest) =>
        c.request<void>('POST', routes.auth.resendVerification, { body, auth: false }),
      logout: () => c.request<void>('POST', routes.auth.logout, { csrf: true }),
      logoutAll: () => c.request<void>('POST', routes.auth.logoutAll),
      forgotPassword: (email: string) =>
        c.request<void>('POST', routes.auth.forgotPassword, {
          body: { email },
          auth: false,
        }),
      resetPassword: (body: ResetPasswordRequest) =>
        c.request<void>('POST', routes.auth.resetPassword, { body, auth: false }),
      changePassword: (body: ChangePasswordRequest) =>
        c.request<void>('POST', routes.auth.changePassword, { body }),
      session: () => c.request<unknown>('GET', routes.auth.session),
    },

    catalog: {
      products: async (query: ProductQuery = {}, options?: RequestOptions) => {
        const mode = query.listingType === 'rent' ? 'RENTAL' : 'SALE';
        const page = query.page ?? 1;
        const limit = query.pageSize ?? 20;

        const filters = {
          mode,
          vendorSlug: query.vendor,
          category: query.category,
        } as const;

        // Check if we have any client-side filters that would change the count
        const hasClientFilters =
          query.kind ||
          query.status ||
          query.condition ||
          query.minPrice !== undefined ||
          query.maxPrice !== undefined ||
          query.brand ||
          query.q ||
          query.sort ||
          query.deal ||
          query.featured ||
          query.onSale ||
          query.minRating !== undefined;

        // If no client-side filters, we can trust the backend's total for pagination
        if (!hasClientFilters) {
          const response = await be.catalog.offers({ ...filters, page, limit }, options);
          const paginated = transformBackendPagination<Record<string, unknown>>(
            response as Record<string, unknown>,
            limit,
          );
          const products = paginated.data.map(transformOfferToProduct);
          return { data: products, meta: paginated.meta };
        }

        // With client-side filters, we need to fetch all data to filter correctly
        const offers = await fetchAllPages((p) =>
          be.catalog.offers({ ...filters, page: p, limit: 100 }, options),
        );

        // Transform offers to products
        const products = offers.map(transformOfferToProduct);

        // Client-side filtering for fields not supported by backend
        let data = products;
        if (query.kind) {
          data = data.filter((p) => p.kind.toLowerCase() === query.kind!.toLowerCase());
        }
        if (query.status) {
          data = data.filter((p) => p.status === query.status);
        }
        if (query.condition) {
          data = data.filter((p) => p.condition === query.condition);
        }
        if (query.minPrice !== undefined) {
          data = data.filter((p) => p.price.amount >= query.minPrice!);
        }
        if (query.maxPrice !== undefined) {
          data = data.filter((p) => p.price.amount <= query.maxPrice!);
        }
        if (query.brand) {
          data = data.filter((p) => p.brand?.toLowerCase().includes(query.brand!.toLowerCase()));
        }
        if (query.q) {
          const q = query.q.toLowerCase();
          data = data.filter(
            (p) =>
              p.title.toLowerCase().includes(q) ||
              p.description.toLowerCase().includes(q) ||
              p.brand?.toLowerCase().includes(q) ||
              p.tags.some((t) => t.toLowerCase().includes(q)),
          );
        }
        if (query.deal) {
          const now = Date.now();
          data = data.filter((p) => p.dealEndsAt && new Date(p.dealEndsAt).getTime() > now);
        }
        if (query.featured) {
          data = data.filter((p) => p.featured);
        }
        if (query.onSale) {
          data = data.filter((p) => p.compareAtPrice && p.compareAtPrice.amount > p.price.amount);
        }
        if (query.minRating !== undefined) {
          data = data.filter((p) => p.rating >= query.minRating!);
        }

        // Client-side sorting
        if (query.sort) {
          const sortBy = query.sort as string;
          let desc = false;
          let field = sortBy;
          if (sortBy.startsWith('-')) {
            desc = true;
            field = sortBy.slice(1);
          } else if (sortBy.endsWith('_desc')) {
            desc = true;
            field = sortBy.slice(0, -5);
          } else if (sortBy.endsWith('_asc')) {
            desc = false;
            field = sortBy.slice(0, -4);
          }
          // Map named frontend sorts onto Product fields (all descending).
          if (field === 'newest') {
            field = 'createdAt';
            desc = true;
          } else if (field === 'popular') {
            field = 'salesCount';
            desc = true;
          } else if (field === 'rating') {
            desc = true;
          }
          data = [...data].sort((a, b) => {
            // Handle special fields
            let aVal: unknown = a[field as keyof Product];
            let bVal: unknown = b[field as keyof Product];

            // For price, use the amount
            if (
              field === 'price' &&
              aVal &&
              bVal &&
              typeof aVal === 'object' &&
              typeof bVal === 'object'
            ) {
              aVal = (aVal as { amount: number }).amount;
              bVal = (bVal as { amount: number }).amount;
            }

            if (aVal === bVal) return 0;
            const result = (aVal as string) < (bVal as string) ? -1 : 1;
            return desc ? -result : result;
          });
        }

        // Paginate the filtered results
        const start = (page - 1) * limit;
        const end = start + limit;
        const paginatedData = data.slice(start, end);

        return {
          data: paginatedData,
          meta: {
            page,
            pageSize: limit,
            total: data.length,
            totalPages: Math.ceil(data.length / limit),
          },
        };
      },
      product: async (idOrSlug: string, options?: RequestOptions) => {
        // The backend has no offer-detail endpoint, so search the offer lists.
        // A product may be a SALE or RENTAL offer — search both, page by page.
        for (const mode of ['SALE', 'RENTAL'] as const) {
          const offers = await fetchAllPages((p) =>
            be.catalog.offers({ mode, page: p, limit: 100 }, options),
          );
          const offer = offers.find((o) => o.id === idOrSlug || o.slug === idOrSlug);
          if (offer) {
            const product = transformOfferToProduct(offer);
            if (mode === 'SALE' && !offer.inventory) {
              const availability = (await be.catalog.availability(
                product.id,
                undefined,
                options,
              )) as {
                canHold: boolean;
                availableQuantity: number;
              };
              product.inventory.quantity = availability.canHold
                ? availability.availableQuantity
                : 0;
            }
            return product;
          }
        }
        throw notFoundError('Product');
      },
      reviews: (productId: string, query: PageParams = {}, options?: RequestOptions) =>
        c.request<Paginated<Review>>('GET', routes.catalog.productReviews, {
          params: { id: productId },
          query,
          ...options,
        }),
      createReview: (
        productId: string,
        body: { rating: number; title: string; body: string },
        options?: RequestOptions,
      ) =>
        c.request<Review>('POST', routes.catalog.productReviews, {
          params: { id: productId },
          body,
          ...options,
        }),
      categories: (query: { group?: Category['group'] } = {}, options?: RequestOptions) =>
        c.request<Category[]>('GET', backendRoutes.catalog.categories, { query, ...options }),
      vendors: async (
        query: PageParams & { type?: string; state?: string } = {},
        options?: RequestOptions,
      ) => {
        const page = query.page ?? 1;
        const limit = query.pageSize ?? 20;
        const list = (page: number, limit: number) =>
          c.request<unknown>('GET', backendRoutes.catalog.vendors, {
            ...options,
            auth: false,
            query: { page, limit },
          });
        if (query.type || query.state) {
          const rows = await fetchAllPages((page) => list(page, 100));
          const vendors = rows
            .map(transformOrganizationToVendor)
            .filter(
              (vendor) =>
                (!query.type || query.type === vendor.type) &&
                (!query.state || query.state === vendor.state),
            );
          const start = (page - 1) * limit;
          return {
            data: vendors.slice(start, start + limit),
            meta: {
              page,
              pageSize: limit,
              total: vendors.length,
              totalPages: Math.ceil(vendors.length / limit),
            },
          };
        }
        const result = transformBackendPagination<Record<string, unknown>>(
          (await list(page, limit)) as Record<string, unknown>,
          limit,
        );
        return { ...result, data: result.data.map(transformOrganizationToVendor) };
      },
      vendor: async (slug: string, options?: RequestOptions) => {
        const vendor = await c.request<Record<string, unknown>>(
          'GET',
          backendRoutes.catalog.vendor(slug),
          {
            ...options,
            auth: false,
            params: { slug },
          },
        );
        return transformOrganizationToVendor(vendor);
      },
      manufacturers: (query: PageParams & { nigerian?: boolean } = {}, options?: RequestOptions) =>
        c.request<Paginated<Manufacturer>>('GET', routes.catalog.manufacturers, {
          query,
          ...options,
        }),
      manufacturer: (slug: string, options?: RequestOptions) =>
        c.request<Manufacturer>('GET', routes.catalog.manufacturer, {
          params: { slug },
          ...options,
        }),
      search: (q: string, options?: RequestOptions) =>
        c.request<SearchResults>('GET', routes.catalog.search, { query: { q }, ...options }),
    },

    services: {
      categories: (options?: RequestOptions) =>
        c.request<ServiceCategory[]>('GET', routes.services.categories, options),
      list: (
        query: PageParams & { category?: string; state?: string; vendor?: string } = {},
        options?: RequestOptions,
      ) => c.request<Paginated<ServiceListing>>('GET', routes.services.list, { query, ...options }),
      detail: (slug: string, options?: RequestOptions) =>
        c.request<ServiceListing>('GET', routes.services.detail, { params: { slug }, ...options }),
      createRequest: (body: ServiceRequestInput, options?: RequestOptions) =>
        c.request<ServiceRequest>('POST', routes.services.requests, { body, ...options }),
      myRequests: (query: PageParams = {}, options?: RequestOptions) =>
        c.request<Paginated<ServiceRequest>>('GET', routes.services.requests, {
          query,
          ...options,
        }),
      quotes: (requestId: string, options?: RequestOptions) =>
        c.request<ServiceQuote[]>('GET', routes.services.requestQuotes, {
          params: { id: requestId },
          ...options,
        }),
    },

    checkout: {
      quote: async (body: CartQuoteRequest, options?: RequestOptions) => {
        // Backend holds are single-offer, so a multi-item cart quote creates
        // one reservation per line and aggregates the minor-unit totals.
        // (Order creation from a reservation remains single-reservation —
        // see confirm() below.)
        const idempotencyKey = options?.headers?.['Idempotency-Key'] as string | undefined;
        if (body.live) {
          const item = body.items[0];
          if (!item || body.items.length !== 1 || item.variantId || body.couponCode) {
            throw new ApiClientError({
              status: 422,
              code: 'unsupported_cart',
              message:
                'Check out one offer at a time. Variants and coupons are unavailable for online payments.',
            });
          }
          const availability = (await be.catalog.availability(item.productId)) as {
            offerVersion: number;
            availableQuantity: number;
            canHold: boolean;
          };
          if (!availability.canHold || availability.availableQuantity < item.quantity) {
            throw new ApiClientError({
              status: 409,
              code: 'insufficient_stock',
              message: 'This quantity is no longer available.',
            });
          }
          const { id } = (await be.reservations.create(
            {
              offerId: item.productId,
              quantity: item.quantity,
              expectedOfferVersion: availability.offerVersion,
            },
            idempotencyKey,
          )) as { id: string };
          try {
            const quote = (await be.reservations.checkoutQuote(id)) as Record<string, unknown>;
            if (
              typeof quote.totalMinor !== 'string' ||
              typeof quote.checkoutTermsVersion !== 'number' ||
              typeof quote.currency !== 'string'
            ) {
              throw new Error('Could not read the current checkout quote.');
            }
            return {
              ...transformReservationToCartQuote({ ...quote, id }, 1),
              reservationIds: [id],
              expiresAt: typeof quote.expiresAt === 'string' ? quote.expiresAt : undefined,
              expectedTotalMinor: quote.totalMinor,
              expectedCheckoutTermsVersion: quote.checkoutTermsVersion,
            };
          } catch (error) {
            await be.reservations.release(id).catch(() => undefined);
            throw error;
          }
        }
        const reservations: Record<string, unknown>[] = [];
        for (const [index, item] of body.items.entries()) {
          const holdDto = transformCartQuoteToCreateHold({
            items: [item],
            couponCode: body.couponCode,
          });
          // A caller-supplied key identifies one logical creation; reuse it
          // only for the first hold so distinct holds are not deduped together.
          const reservation = await be.reservations.create(
            holdDto,
            index === 0 ? idempotencyKey : undefined,
          );
          reservations.push(reservation as Record<string, unknown>);
        }
        const first = reservations[0];
        if (!first) throw new Error('Cart quote must have at least one item');
        const sumMinor = (key: string) =>
          String(reservations.reduce((sum, r) => sum + Number(r[key] ?? 0), 0));
        return {
          ...transformReservationToCartQuote({
            ...first,
            items: reservations.flatMap((r) => (r.items as unknown[]) ?? []),
            subtotalMinor: sumMinor('subtotalMinor'),
            shippingMinor: sumMinor('shippingMinor'),
            taxMinor: sumMinor('taxMinor'),
            discountMinor: sumMinor('discountMinor'),
            totalMinor: sumMinor('totalMinor'),
          }),
          reservationIds: reservations.map((r) => r.id as string),
          expiresAt: undefined,
          expectedTotalMinor: undefined,
          expectedCheckoutTermsVersion: undefined,
        };
      },
      createPaymentIntent: (body: CreatePaymentIntentRequest, options?: RequestOptions) =>
        c.request<PaymentIntent>('POST', routes.checkout.paymentIntent, { body, ...options }),
      confirm: async (body: ConfirmCheckoutRequest, options?: RequestOptions) => {
        // Mock-demo compatibility: the 0002 test card is declined before any
        // order is created (previously enforced by the mock shop handler).
        if (body.paymentMethod?.last4 === '0002') {
          throw new ApiClientError({
            status: 402,
            code: 'card_declined',
            message: 'Your card was declined. Try a different card.',
          });
        }
        // The backend orders from a reservation, not a payment intent. Prefer
        // the explicit reservation id(s) (from the cart quote); fall back to
        // the legacy paymentIntentId field. A multi-item quote holds one
        // reservation per line, so one order is created per reservation and
        // the first order is returned.
        const reservationId = body.reservationId ?? body.paymentIntentId;
        const reservationIds =
          body.reservationIds && body.reservationIds.length > 0
            ? body.reservationIds
            : reservationId
              ? [reservationId]
              : [];
        if (reservationIds.length === 0) throw notFoundError('Reservation');
        const idempotencyKey = options?.headers?.['Idempotency-Key'] as string | undefined;
        let firstOrder: Record<string, unknown> | undefined;
        for (const [index, id] of reservationIds.entries()) {
          // Expected total: caller-supplied (single-reservation case, from
          // the quote) or read from the backend reservation checkout quote.
          // Never fabricate it.
          let expectedTotalMinor =
            reservationIds.length === 1 ? body.expectedTotalMinor : undefined;
          if (!expectedTotalMinor) {
            const quoteRes = (await be.reservations.checkoutQuote(id)) as Record<string, unknown>;
            const total = quoteRes.totalMinor ?? quoteRes.expectedTotalMinor;
            if (total === undefined || total === null) {
              throw new ApiClientError({
                status: 422,
                code: 'total_unavailable',
                message: 'Could not determine the reservation total to confirm checkout.',
              });
            }
            expectedTotalMinor = String(total);
          }
          const orderDto = transformConfirmCheckoutToCreateOrder({
            reservationId: id,
            expectedTotalMinor,
            currency: body.currency ?? 'NGN',
            expectedCheckoutTermsVersion: body.expectedCheckoutTermsVersion,
            shippingAddress: body.shippingAddress,
          });
          const backendOrder = await be.orders.create(
            orderDto,
            index === 0 ? (body.idempotencyKey ?? idempotencyKey) : undefined,
          );
          firstOrder ??= backendOrder as Record<string, unknown>;
        }
        return transformBackendOrderToOrder(firstOrder!);
      },
    },

    me: {
      profile: (options?: RequestOptions) => c.request<User>('GET', routes.me.profile, options),
      updateProfile: (body: { name?: string; phone?: string }, options?: RequestOptions) =>
        c.request<User>('PATCH', routes.me.profile, { body, ...options }),
      orders: async (query: PageParams & { status?: string } = {}, options?: RequestOptions) => {
        const page = query.page ?? 1;
        const limit = query.pageSize ?? 20;
        // The backend orders list has no status filter — apply it client-side
        // over all pages when requested.
        if (query.status) {
          const rawOrders = await fetchAllPages((p) =>
            be.orders.list({ page: p, limit: 100 }, options),
          );
          const wanted = query.status.toLowerCase();
          const orders = rawOrders
            .map(transformBackendOrderToOrder)
            .filter((o) => String(o.status).toLowerCase() === wanted);
          const start = (page - 1) * limit;
          return {
            data: orders.slice(start, start + limit),
            meta: {
              page,
              pageSize: limit,
              total: orders.length,
              totalPages: Math.ceil(orders.length / limit),
            },
          };
        }
        const response = await be.orders.list({ page, limit }, options);
        const paginated = transformBackendPagination<Record<string, unknown>>(
          Array.isArray(response)
            ? { data: response, pagination: { page, limit, hasMore: response.length === limit } }
            : (response as Record<string, unknown>),
          limit,
        );
        return { data: paginated.data.map(transformBackendOrderToOrder), meta: paginated.meta };
      },
      order: async (id: string, options?: RequestOptions) => {
        const backendOrder = await be.orders.detail(id, options);
        return transformBackendOrderToOrder(backendOrder as Record<string, unknown>);
      },
      addresses: (options?: RequestOptions) =>
        c.request<Address[]>('GET', routes.me.addresses, options),
      addAddress: (
        body: AddressInput & { isDefault?: boolean; label?: string },
        options?: RequestOptions,
      ) => c.request<Address>('POST', routes.me.addresses, { body, ...options }),
      deleteAddress: (id: string, options?: RequestOptions) =>
        c.request<void>('DELETE', routes.me.address, { params: { id }, ...options }),
      referrals: (options?: RequestOptions) =>
        c.request<ReferralSummary>('GET', routes.me.referrals, options),
      notifications: (query: PageParams = {}, options?: RequestOptions) =>
        c.request<Paginated<Notification>>('GET', routes.me.notifications, { query, ...options }),
      markNotificationRead: (id: string, options?: RequestOptions) =>
        c.request<Notification>('POST', routes.me.notificationRead, { params: { id }, ...options }),
    },

    live: {
      sessions: (
        query: PageParams & { status?: LiveSessionStatus; type?: LiveSessionType } = {},
        options?: RequestOptions,
      ) => c.request<Paginated<LiveSession>>('GET', routes.live.sessions, { query, ...options }),
      session: (id: string, options?: RequestOptions) =>
        c.request<LiveSession>('GET', routes.live.session, { params: { id }, ...options }),
      messages: (id: string, options?: RequestOptions) =>
        c.request<LiveChatMessage[]>('GET', routes.live.messages, { params: { id }, ...options }),
      postMessage: (
        id: string,
        body: { body: string; isQuestion?: boolean },
        options?: RequestOptions,
      ) =>
        c.request<LiveChatMessage>('POST', routes.live.messages, {
          params: { id },
          body,
          ...options,
        }),
    },

    content: {
      pages: (section?: ContentSection, options?: RequestOptions) =>
        c.request<ContentPage[]>('GET', routes.content.pages, { query: { section }, ...options }),
      page: (slug: string, options?: RequestOptions) =>
        c.request<ContentPage>('GET', routes.content.page, { params: { slug }, ...options }),
      submitBusinessQuote: (
        body: QuoteRequestInput & { topic?: string },
        options?: RequestOptions,
      ) =>
        c.request<{ id: string; status: string }>('POST', routes.content.businessQuote, {
          body,
          auth: false,
          ...options,
        }),
    },
  };
};
