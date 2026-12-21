/**
 * Backend-native SDK endpoints derived from the live OpenAPI specification.
 *
 * These methods call the actual MITDrone backend (`/api/v1` + `/health`) using
 * the exact paths, methods, and request schemas from the live specification.
 * They are separate from the existing mocked-demo endpoints in
 * `packages/sdk/src/endpoints/{public,seller,admin}.ts`.
 *
 * Response bodies that are undocumented in the spec (`{}`) are typed as
 * `unknown`. No frontend response schemas are fabricated.
 *
 * CSRF: The spec lists `x-csrf-token` as an optional header on inventory,
 * reservation, order and checkout-terms operations (required only on logout).
 * The client attaches the token whenever one is available — from
 * `getCsrfToken` (populated by the auth controller from login/session
 * responses) or a readable CSRF cookie — and otherwise sends the request
 * without it, letting the backend decide. Tokens are never fabricated.
 *
 * Idempotency: Reservation creation and order creation require an
 * `Idempotency-Key` header. Use `generateIdempotencyKey()` from
 * `@mitdrone/types` to create keys.
 */

import {
  backendRoutes,
  generateIdempotencyKey,
  type AdjustStockDto,
  type ApplicationDto,
  type ApplicationReviewDto,
  type BlockAssetDto,
  type ChangePasswordDto,
  type CheckoutTermsDto,
  type CreateAssetDto,
  type CreateHoldDto,
  type CreateOfferDto,
  type CreateOrderDto,
  type CreateProductDto,
  type CreateStockDto,
  type CreateUploadDto,
  type EmailDto,
  type LoginDto,
  type MemberDto,
  type ReasonDto,
  type RegisterDto,
  type ResubmitApplicationDto,
  type ResubmitServiceProviderApplicationDto,
  type ReviewDto,
  type ResetPasswordDto,
  type RentalTermsDto,
  type ServiceProviderApplicationDto,
  type UpdateAssetDto,
  type UpdateOfferDto,
  type VersionDto,
  type VerifyEmailDto,
  type HealthLiveResponse,
  type RegistrationTermsResponse,
  type InitializePaymentResponse,
  type VerifyPaymentResponse,
  type Order,
  type Paginated,
} from '@mitdrone/types';

import { idempotencyHeaders } from '../idempotency';
import { transformBackendOrderToOrder } from '../transform';

import type { ApiClient, RequestOptions } from '../client';

/**
 * Merge extra headers (e.g. Idempotency-Key) with per-request options.
 */
function withHeaders(
  options: RequestOptions = {},
  extra: Record<string, string> = {},
): RequestOptions {
  return {
    ...options,
    headers: { ...options.headers, ...extra },
  };
}

/**
 * Backend-native endpoints, grouped by domain.
 */
function dashboardOrder(raw: Record<string, unknown>): Order {
  const order = transformBackendOrderToOrder(raw);
  return {
    ...order,
    commission: {
      amount: Number(raw.commissionMinor ?? 0),
      currency: order.total.currency,
    },
  };
}

export const backendEndpoints = (c: ApiClient) => ({
  dashboardOrders: {
    list: async (path: string, query: { page?: number; limit?: number }) => {
      const result = await c.request<Paginated<Record<string, unknown>>>('GET', path, { query });
      return { ...result, data: result.data.map(dashboardOrder) };
    },
    detail: async (path: string, id: string) => {
      const raw = await c.request<Record<string, unknown>>(
        'GET',
        `${path}/${encodeURIComponent(id)}`,
      );
      return {
        order: dashboardOrder(raw),
        payment: raw.payment as { status?: string; providerReference?: string } | undefined,
      };
    },
  },
  commission: {
    get: () => c.request<{ rateBasisPoints: number }>('GET', backendRoutes.commission.admin),
    update: (rateBasisPoints: number) =>
      c.request<{ rateBasisPoints: number }>('PATCH', backendRoutes.commission.admin, {
        body: { rateBasisPoints },
      }),
    listing: (id: string) =>
      c.request<{ rateBasisPoints: number }>('GET', backendRoutes.commission.listing(id)),
  },
  /* ------------------------------------------------------------- auth */
  // Auth paths match the frontend's existing routes exactly; the backend
  // spec documents the same endpoints. Request/response DTOs are typed
  // against the OpenAPI component schemas.
  auth: {
    registrationTerms: () =>
      c.request<RegistrationTermsResponse>('GET', backendRoutes.auth.registrationTerms, {
        auth: false,
      }),
    register: (body: RegisterDto) =>
      c.request<unknown>('POST', backendRoutes.auth.register, {
        body,
        auth: false,
      }),
    verifyEmail: (body: VerifyEmailDto) =>
      c.request<unknown>('POST', backendRoutes.auth.verifyEmail, {
        body,
        auth: false,
      }),
    resendVerification: (body: EmailDto) =>
      c.request<unknown>('POST', backendRoutes.auth.resendVerification, {
        body,
        auth: false,
      }),
    forgotPassword: (body: EmailDto) =>
      c.request<unknown>('POST', backendRoutes.auth.forgotPassword, {
        body,
        auth: false,
      }),
    resetPassword: (body: ResetPasswordDto) =>
      c.request<unknown>('POST', backendRoutes.auth.resetPassword, {
        body,
        auth: false,
      }),
    login: (body: LoginDto) =>
      c.request<unknown>('POST', backendRoutes.auth.login, {
        body,
        auth: false,
      }),
    session: () => c.request<unknown>('GET', backendRoutes.auth.session),
    logout: () => c.request<unknown>('POST', backendRoutes.auth.logout, { csrf: true }),
    logoutAll: () => c.request<unknown>('POST', backendRoutes.auth.logoutAll),
    changePassword: (body: ChangePasswordDto) =>
      c.request<unknown>('POST', backendRoutes.auth.changePassword, {
        body,
      }),
  },

  /* ---------------------------------------------------------- organizations */
  organizations: {
    vendorApplication: () =>
      c.request<{
        draft: { details: Record<string, unknown>; step: number; version: number } | null;
        application:
          | (Omit<ApplicationDto, 'acceptedTerms' | 'termsVersion'> & {
              id: string;
              version: number;
              status: string;
              reviewReason: string | null;
              application: { details: Record<string, unknown> };
            })
          | null;
      }>('GET', backendRoutes.organizations.vendorApplication),
    saveVendorApplication: (body: {
      details: Record<string, unknown>;
      step: number;
      version: number;
    }) =>
      c.request<{ version: number }>('PUT', backendRoutes.organizations.vendorApplication, {
        body,
      }),
    list: (query: { page?: number; limit?: number } = {}, options?: { signal?: AbortSignal }) =>
      c.request<unknown>('GET', backendRoutes.organizations.list, {
        query,
        ...options,
      }),
    detail: (id: string, options?: { signal?: AbortSignal }) =>
      c.request<unknown>('GET', backendRoutes.organizations.detail(id), options),
    apply: (body: ApplicationDto) =>
      c.request<unknown>('POST', backendRoutes.organizations.applications, {
        body,
      }),
    applyAsServiceProvider: (body: ServiceProviderApplicationDto) =>
      c.request<unknown>('POST', backendRoutes.organizations.serviceProviderApplications, { body }),
    resubmitApplication: (id: string, body: ResubmitApplicationDto) =>
      c.request<unknown>('PATCH', backendRoutes.organizations.application(id), { body }),
    resubmitServiceProviderApplication: (id: string, body: ResubmitServiceProviderApplicationDto) =>
      c.request<unknown>('PATCH', backendRoutes.organizations.serviceProviderApplication(id), {
        body,
      }),
    addMember: (id: string, body: MemberDto) =>
      c.request<unknown>('POST', backendRoutes.organizations.memberships(id), {
        body,
      }),
    removeMember: (id: string, userId: string) =>
      c.request<unknown>('DELETE', backendRoutes.organizations.membership(id, userId)),
  },

  /* ---------------------------------------------------------- org review (staff) */
  orgReview: {
    detail: (id: string) =>
      c.request<{
        id: string;
        name: string;
        status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED' | 'MORE_INFORMATION_REQUIRED';
        version: number;
        businessEmail: string | null;
        phone: string | null;
        description: string | null;
        reviewReason: string | null;
        application: {
          kind: 'VENDOR' | 'SERVICE_PROVIDER';
          details: Record<string, string | string[] | null>;
        } | null;
      }>('GET', backendRoutes.orgReview.detail(id)),
    queue: (
      query: {
        page?: number;
        limit?: number;
        status?: string;
        kind?: string;
      } = {},
    ) => c.request<unknown>('GET', backendRoutes.orgReview.queue, { query }),
    review: (id: string, body: ApplicationReviewDto) =>
      c.request<unknown>('POST', backendRoutes.orgReview.review(id), {
        body,
        csrf: true,
      }),
    suspend: (id: string, body: ReasonDto) =>
      c.request<unknown>('POST', backendRoutes.orgReview.suspend(id), {
        body,
        csrf: true,
      }),
  },

  /* ----------------------------------------------------------------- catalog */
  catalog: {
    offers: (
      query: {
        mode?: 'SALE' | 'RENTAL';
        vendorSlug?: string;
        category?: string;
        page?: number;
        limit?: number;
      } = {},
      options?: { signal?: AbortSignal },
    ) => c.request<unknown>('GET', backendRoutes.catalog.offers, { query, ...options }),
    products: (query: { page?: number; limit?: number } = {}, options?: { signal?: AbortSignal }) =>
      c.request<unknown>('GET', backendRoutes.catalog.products, { query, ...options }),
    availability: (
      offerId: string,
      query?: {
        startsAt?: string;
        endsAt?: string;
      },
      options?: { signal?: AbortSignal },
    ) =>
      c.request<unknown>('GET', backendRoutes.catalog.availability(offerId), { query, ...options }),
    offerImages: (offerId: string, options?: { signal?: AbortSignal }) =>
      c.request<unknown>('GET', backendRoutes.catalog.offerImages(offerId), { ...options }),
    productImages: (productId: string, options?: { signal?: AbortSignal }) =>
      c.request<unknown>('GET', backendRoutes.catalog.productImages(productId), { ...options }),
  },

  /* ------------------------------------------------------------ vendor offers */
  vendorOffers: {
    list: (
      organizationId: string,
      query: {
        page?: number;
        limit?: number;
        status?: string;
      } = {},
      options?: { signal?: AbortSignal },
    ) =>
      c.request<unknown>('GET', backendRoutes.vendorOffers.list(organizationId), {
        query,
        ...options,
      }),
    create: (organizationId: string, body: CreateOfferDto) =>
      c.request<unknown>('POST', backendRoutes.vendorOffers.create(organizationId), {
        body,
        csrf: true,
      }),
    update: (organizationId: string, id: string, body: UpdateOfferDto) =>
      c.request<unknown>('PATCH', backendRoutes.vendorOffers.detail(organizationId, id), {
        body,
        csrf: true,
      }),
    submit: (organizationId: string, id: string, body: VersionDto) =>
      c.request<unknown>('POST', backendRoutes.vendorOffers.submit(organizationId, id), {
        body,
        csrf: true,
      }),
    archive: (organizationId: string, id: string, body: VersionDto) =>
      c.request<unknown>('POST', backendRoutes.vendorOffers.archive(organizationId, id), {
        body,
        csrf: true,
      }),
  },

  /* ------------------------------------------------------------------- inventory */
  inventory: {
    initializeStock: (organizationId: string, offerId: string, body: CreateStockDto) =>
      c.request<unknown>('POST', backendRoutes.inventory.stock(organizationId, offerId), {
        body,
        csrf: true,
      }),
    getStock: (organizationId: string, offerId: string) =>
      c.request<unknown>('GET', backendRoutes.inventory.stock(organizationId, offerId), {
        csrf: true,
      }),
    adjustStock: (organizationId: string, offerId: string, body: AdjustStockDto) =>
      c.request<unknown>(
        'POST',
        backendRoutes.inventory.stockAdjustments(organizationId, offerId),
        { body, csrf: true },
      ),
    configureRentalTerms: (organizationId: string, offerId: string, body: RentalTermsDto) =>
      c.request<unknown>('PUT', backendRoutes.inventory.rentalTerms(organizationId, offerId), {
        body,
        csrf: true,
      }),
    getRentalTerms: (organizationId: string, offerId: string) =>
      c.request<unknown>('GET', backendRoutes.inventory.rentalTerms(organizationId, offerId), {
        csrf: true,
      }),
    createAsset: (organizationId: string, body: CreateAssetDto) =>
      c.request<unknown>('POST', backendRoutes.inventory.assets(organizationId), {
        body,
        csrf: true,
      }),
    listAssets: (
      organizationId: string,
      query?: {
        page?: number;
        limit?: number;
        status?: string;
      },
    ) =>
      c.request<unknown>('GET', backendRoutes.inventory.assets(organizationId), {
        query,
        csrf: true,
      }),
    updateAsset: (organizationId: string, id: string, body: UpdateAssetDto) =>
      c.request<unknown>('PATCH', backendRoutes.inventory.asset(organizationId, id), {
        body,
        csrf: true,
      }),
    blockAsset: (organizationId: string, id: string, body: BlockAssetDto) =>
      c.request<unknown>('POST', backendRoutes.inventory.assetBlocks(organizationId, id), {
        body,
        csrf: true,
      }),
    releaseBlock: (organizationId: string, id: string, blockId: string) =>
      c.request<unknown>(
        'DELETE',
        backendRoutes.inventory.assetBlock(organizationId, id, blockId),
        { csrf: true },
      ),
    getAssetCalendar: (
      organizationId: string,
      id: string,
      query: { startsAt: string; endsAt: string },
    ) =>
      c.request<unknown>('GET', backendRoutes.inventory.assetCalendar(organizationId, id), {
        query,
        csrf: true,
      }),
  },

  /* ------------------------------------------------------------ staff catalog */
  staffCatalog: {
    createProduct: (body: CreateProductDto) =>
      c.request<unknown>('POST', backendRoutes.staffCatalog.createProduct, {
        body,
        csrf: true,
      }),
    offerQueue: (
      query: {
        page?: number;
        limit?: number;
        status?: string;
      } = {},
    ) =>
      c.request<unknown>('GET', backendRoutes.staffCatalog.offerQueue, {
        query,
      }),
    reviewOffer: (id: string, body: ReviewDto) =>
      c.request<unknown>('POST', backendRoutes.staffCatalog.reviewOffer(id), {
        body,
        csrf: true,
      }),
    getCheckoutTerms: (offerId: string) =>
      c.request<unknown>('GET', backendRoutes.staffCatalog.checkoutTerms(offerId), {
        csrf: true,
      }),
    putCheckoutTerms: (offerId: string, body: CheckoutTermsDto) =>
      c.request<unknown>('PUT', backendRoutes.staffCatalog.checkoutTerms(offerId), {
        body,
        csrf: true,
      }),
  },

  /* --------------------------------------------------------------- reservations */
  reservations: {
    list: (query: { page?: number; limit?: number } = {}) =>
      c.request<unknown>('GET', backendRoutes.reservations.list, { query, csrf: true }),
    create: (body: CreateHoldDto, idempotencyKey?: string) =>
      c.request<unknown>(
        'POST',
        backendRoutes.reservations.create,
        withHeaders(
          { body, csrf: true },
          idempotencyHeaders(idempotencyKey ?? generateIdempotencyKey()),
        ),
      ),
    detail: (id: string) =>
      c.request<unknown>('GET', backendRoutes.reservations.detail(id), { csrf: true }),
    release: (id: string) =>
      c.request<unknown>('POST', backendRoutes.reservations.release(id), { csrf: true }),
    checkoutQuote: (id: string) =>
      c.request<unknown>('GET', backendRoutes.reservations.checkoutQuote(id)),
  },

  /* ------------------------------------------------------------------- orders */
  orders: {
    list: (query: { page?: number; limit?: number } = {}, options?: { signal?: AbortSignal }) =>
      c.request<unknown>('GET', backendRoutes.orders.list, { query, csrf: true, ...options }),
    create: (body: CreateOrderDto, idempotencyKey?: string) =>
      c.request<unknown>(
        'POST',
        backendRoutes.orders.create,
        withHeaders(
          { body, csrf: true },
          idempotencyHeaders(idempotencyKey ?? generateIdempotencyKey()),
        ),
      ),
    detail: (id: string, options?: { signal?: AbortSignal }) =>
      c.request<unknown>('GET', backendRoutes.orders.detail(id), { csrf: true, ...options }),
    cancel: (id: string) =>
      c.request<unknown>('POST', backendRoutes.orders.cancel(id), { csrf: true }),
    initializePayment: (id: string) =>
      c.request<InitializePaymentResponse>('POST', backendRoutes.orders.payment(id), {
        csrf: true,
      }),
    verifyPayment: (id: string) =>
      c.request<VerifyPaymentResponse>('POST', backendRoutes.orders.paymentVerify(id), {
        csrf: true,
      }),
    getPayment: (id: string) =>
      c.request<VerifyPaymentResponse>('GET', backendRoutes.orders.payment(id), { csrf: true }),
  },

  /* ------------------------------------------------------------------- payments */
  payments: {
    paystackWebhook: () =>
      c.request<unknown>('POST', backendRoutes.payments.paystackWebhook, {
        auth: false,
        csrf: false,
      }),
    staffReviews: (query: { page?: number; limit?: number } = {}) =>
      c.request<unknown>('GET', backendRoutes.payments.staffReviews, { query }),
  },

  /* -------------------------------------------------------------------- files */

  /**
   * R2 presigned-upload flow (response bodies undocumented in the spec):
   *   1. `createUpload` requests a presigned PUT URL for an existing resource.
   *   2. The client PUTs the file bytes directly to that URL (object storage).
   *   3. `complete` finalises the upload; the completed file carries the
   *      public URL used by the storefront.
   * Field names in the undocumented responses are resolved defensively by
   * `useBackendUploadFile` — see hooks/backend.ts.
   */
  files: {
    list: (query: { purpose: string; resourceId: string; page?: number; limit?: number }) =>
      c.request<unknown>('GET', backendRoutes.files.list, { query }),
    createUpload: (body: CreateUploadDto) =>
      c.request<unknown>('POST', backendRoutes.files.uploads, { body, csrf: true }),
    complete: (id: string) =>
      c.request<unknown>('POST', backendRoutes.files.complete(id), { csrf: true }),
    download: (id: string) => c.request<unknown>('GET', backendRoutes.files.download(id)),
    remove: (id: string) =>
      c.request<unknown>('DELETE', backendRoutes.files.detail(id), { csrf: true }),
  },

  /* ------------------------------------------------------------------- health */
  health: {
    live: () =>
      c.request<HealthLiveResponse>('GET', backendRoutes.health.live, {
        auth: false,
        baseUrlOverride: c.baseUrl.replace(/\/api\/v1$/, ''),
      }),
    ready: () =>
      c.request<unknown>('GET', backendRoutes.health.ready, {
        auth: false,
        baseUrlOverride: c.baseUrl.replace(/\/api\/v1$/, ''),
      }),
  },
});
