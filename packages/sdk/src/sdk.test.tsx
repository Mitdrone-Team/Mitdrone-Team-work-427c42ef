import { MOCK_PASSWORD } from '@mitdrone/data';
import { resetDb, setMockConfig } from '@mitdrone/mocks';
import { server } from '@mitdrone/mocks/node';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { useBackendUploadFile } from './hooks/backend';
import { useAddresses, useDeleteAddress, useInfiniteProducts, useProducts } from './hooks/public';
import {
  formatCardNumber,
  isMockStripeKey,
  luhnValid,
  toPaymentMethod,
  validateCard,
} from './payments-mock';
import { transformBackendPagination } from './transform';

import {
  api,
  configureApiClient,
  getErrorMessage,
  getFieldErrors,
  isApiError,
  makeQueryClient,
} from './index';

import type { ReactNode } from 'react';

const BASE = 'http://api.test/api/v1';
let testFetch: typeof fetch;

beforeAll(() => {
  setMockConfig({ latency: false });
  server.listen({ onUnhandledRequest: 'error' });
  const interceptedFetch = globalThis.fetch.bind(globalThis);
  // jsdom's AbortSignal is a different realm from Node/undici's, which MSW uses here.
  // Cancellation is covered by the browser integration; unit hook requests omit this signal.
  testFetch = (input, init) => interceptedFetch(input, { ...init, signal: undefined });
});
beforeEach(() => {
  resetDb();
  setMockConfig({ errorRate: 0 });
  configureApiClient({
    baseUrl: BASE,
    getAccessToken: undefined,
    getCsrfToken: () => 'test-csrf-token',
    onAuthFailure: undefined,
    onError: undefined,
    fetch: testFetch,
  });
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const wrapper = () => {
  const client = makeQueryClient();
  client.setDefaultOptions({
    queries: { retry: false, staleTime: 0 },
    mutations: { retry: false },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
};

async function loginAs(email: string) {
  const { tokens, user } = (await api.auth.login({
    email,
    password: MOCK_PASSWORD,
  })) as { tokens: { accessToken: string }; user: { id: string } };
  configureApiClient({ getAccessToken: () => tokens.accessToken });
  return { tokens, user };
}

describe('client', () => {
  it('returns typed data and serialises query params', async () => {
    const page = await api.catalog.products({ kind: 'drone', pageSize: 3, sort: 'price_desc' });
    expect(page.data).toHaveLength(3);
    expect(page.data[0]!.price.amount).toBeGreaterThanOrEqual(page.data[1]!.price.amount);
  });

  it('preserves live offer IDs, minor units and pagination across search and detail', async () => {
    const offer = {
      id: 'sale-1',
      product: { name: 'Thermal camera', slug: 'camera' },
      mode: 'SALE',
      amountMinor: '150000',
      currency: 'NGN',
    };
    server.use(
      http.get(`${BASE}/catalog/offers`, ({ request }) => {
        const limit = Number(new URL(request.url).searchParams.get('limit'));
        return HttpResponse.json({
          data: [offer],
          pagination: { page: 1, limit, hasMore: limit === 1 },
        });
      }),
      http.get(`${BASE}/catalog/offers/sale-1/availability`, () =>
        HttpResponse.json({ canHold: true, availableQuantity: 2 }),
      ),
    );
    const page = await api.catalog.products({ pageSize: 1 });
    expect(page.meta.totalPages).toBe(2);
    expect(page.data[0]).toMatchObject({
      slug: 'sale-1',
      title: 'Thermal camera',
      status: 'active',
      price: { amount: 150000 },
    });
    expect((await api.catalog.products({ q: 'thermal' })).data).toEqual(page.data);
    expect((await api.catalog.products({ q: 'unrelated' })).data).toEqual([]);
    expect(await api.catalog.product(page.data[0]!.slug)).toMatchObject({
      id: offer.id,
      inventory: { quantity: 2 },
      price: { amount: 150000 },
    });
  });

  it('filters offers by category slug and reads the category from the backend product', async () => {
    server.use(
      http.get(`${BASE}/catalog/offers`, ({ request }) => {
        expect(new URL(request.url).searchParams.get('category')).toBe('thermal-cameras');
        return HttpResponse.json({
          data: [
            {
              id: 'offer-1',
              mode: 'SALE',
              product: {
                name: 'Thermal camera',
                categoryId: 'cat_thermal-cameras',
                category: { group: 'equipment' },
              },
            },
          ],
          pagination: { page: 1, limit: 20, hasMore: false },
        });
      }),
    );
    const result = await api.catalog.products({ category: 'thermal-cameras' });
    expect(result.data).toMatchObject([
      { id: 'offer-1', kind: 'equipment', categoryIds: ['cat_thermal-cameras'] },
    ]);
  });

  it('maps API errors to ApiClientError with field errors', async () => {
    const onError = vi.fn();
    configureApiClient({ onError });
    const error = await api.auth
      .register({
        email: 'ibrahim@mitdrone.test',
        fullName: 'Ibrahim Musa',
        phone: '+2348031234567',
        acceptedTerms: true,
        termsVersion: 'v1',
        password: 'Password12345678!',
        confirmPassword: 'Password12345678!',
      })
      .catch((e: unknown) => e);
    expect(isApiError(error)).toBe(true);
    if (isApiError(error)) {
      expect(error.status).toBe(409);
      expect(error.code).toBe('email_taken');
    }
    expect(getFieldErrors(error)).toEqual({ email: 'Email already in use' });
    expect(getErrorMessage(error)).toMatch(/already exists/);
    expect(onError).toHaveBeenCalledOnce();
  });

  it('wraps network failures', async () => {
    configureApiClient({ fetch: () => Promise.reject(new TypeError('boom')) });
    const error = await api.catalog.categories().catch((e: unknown) => e);
    expect(isApiError(error) && error.status === 0 && error.code === 'network_error').toBe(true);
    configureApiClient({ fetch: undefined });
  });

  it('attaches the bearer token', async () => {
    await expect(api.me.orders()).rejects.toMatchObject({ status: 401 });
    await loginAs('ibrahim@mitdrone.test');
    const orders = await api.me.orders({ pageSize: 5 });
    expect(orders.data.length).toBeGreaterThan(0);
  });

  it('calls onAuthFailure when the cookie session has expired', async () => {
    const onAuthFailure = vi.fn();
    configureApiClient({
      getAccessToken: undefined,
      onAuthFailure,
    });
    await expect(api.me.orders()).rejects.toMatchObject({ status: 401 });
    expect(onAuthFailure).toHaveBeenCalledOnce();
  });

  it('includes cookies and a CSRF header on authenticated mutations', async () => {
    const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.credentials).toBe('include');
      expect(new Headers(init?.headers).get('x-csrf-token')).toBe('test-csrf-token');
      return Response.json({ id: 'address-1' });
    });
    configureApiClient({ fetch });
    await api.me.addAddress({
      fullName: 'Ibrahim Musa',
      phone: '08031234567',
      line1: '12 Zaria Road',
      city: 'Zaria',
      state: 'Kaduna',
      country: 'NG',
    });
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('sends the mutation without a CSRF header when no token is configured', async () => {
    const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.credentials).toBe('include');
      expect(new Headers(init?.headers).get('x-csrf-token')).toBeNull();
      return Response.json({ id: 'address-1' });
    });
    configureApiClient({ fetch, getCsrfToken: undefined });
    await api.me.addAddress({
      fullName: 'Ibrahim Musa',
      phone: '08031234567',
      line1: '12 Zaria Road',
      city: 'Zaria',
      state: 'Kaduna',
      country: 'NG',
    });
    expect(fetch).toHaveBeenCalledOnce();
  });
});

describe('hooks', () => {
  it('useProducts loads a page', async () => {
    const { result } = renderHook(() => useProducts({ pageSize: 4 }), { wrapper: wrapper() });
    await waitFor(() => {
      if (result.current.isError) throw result.current.error;
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data?.data).toHaveLength(4);
  });

  it('useInfiniteProducts pages forward', async () => {
    // Read `data` during render (as a component would) so TanStack tracks it.
    const { result } = renderHook(
      () => {
        const query = useInfiniteProducts({ pageSize: 10 });
        return { query, pages: query.data?.pages.length ?? 0, hasNext: query.hasNextPage };
      },
      { wrapper: wrapper() },
    );
    await waitFor(() => {
      if (result.current.query.isError) throw result.current.query.error;
      expect(result.current.pages).toBe(1);
    });
    expect(result.current.hasNext).toBe(true);
    await act(async () => {
      await result.current.query.fetchNextPage();
    });
    await waitFor(() => expect(result.current.pages).toBe(2));
  });

  it('optimistic delete rolls back when the request fails', async () => {
    await loginAs('ibrahim@mitdrone.test');
    const { result } = renderHook(() => ({ list: useAddresses(), del: useDeleteAddress() }), {
      wrapper: wrapper(),
    });
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    const before = result.current.list.data!;
    expect(before.length).toBe(1);

    setMockConfig({ errorRate: 1 });
    await act(async () => {
      await result.current.del.mutateAsync(before[0]!.id).catch(() => undefined);
    });
    expect(result.current.list.data).toHaveLength(1);

    setMockConfig({ errorRate: 0 });
    await act(async () => {
      await result.current.del.mutateAsync(before[0]!.id);
    });
    await waitFor(() => expect(result.current.list.data).toHaveLength(0));
  });
});

describe('payments mock', () => {
  it('validates cards like Stripe test cards', () => {
    expect(luhnValid('4242 4242 4242 4242')).toBe(true);
    expect(luhnValid('4242 4242 4242 4241')).toBe(false);
    const ok = validateCard({ number: '4242 4242 4242 4242', expiry: '12/40', cvc: '123' });
    expect(ok).toMatchObject({ valid: true, brand: 'visa', last4: '4242' });
    expect(validateCard({ number: '4242', expiry: '01/20', cvc: '1' }).errors).toMatchObject({
      number: expect.any(String),
      expiry: expect.any(String),
      cvc: expect.any(String),
    });
    expect(validateCard({ number: '3782 822463 10005', expiry: '12/40', cvc: '1234' }).brand).toBe(
      'amex',
    );
  });
  it('formats numbers, derives the payment method and detects mock keys', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(toPaymentMethod({ number: '4000 0000 0000 0002' })).toEqual({
      last4: '0002',
      brand: 'visa',
    });
    expect(isMockStripeKey('pk_test_mitdrone_mock')).toBe(true);
    expect(isMockStripeKey('pk_test_51Abc')).toBe(false);
  });
});

describe('checkout quote -> confirm (reservation based)', () => {
  const shippingAddress = {
    fullName: 'Ibrahim Musa',
    phone: '08031234567',
    line1: '12 Zaria Road',
    city: 'Zaria',
    state: 'Kaduna',
    country: 'NG',
  };

  it('creates a fetchable paid order from the quote reservation', async () => {
    await loginAs('ibrahim@mitdrone.test');
    const products = await api.catalog.products({ kind: 'drone', pageSize: 1 });
    const product = products.data[0]!;
    const items = [{ productId: product.id, quantity: 1 }];

    const quote = await api.checkout.quote({ items });
    expect(quote.reservationIds).toHaveLength(1);
    expect(quote.total.amount).toBeGreaterThan(0);

    const order = await api.checkout.confirm({
      items,
      shippingAddress,
      paymentIntentId: quote.reservationIds[0]!,
      reservationId: quote.reservationIds[0]!,
      reservationIds: quote.reservationIds,
      expectedTotalMinor: String(Math.round(quote.total.amount * 100)),
      paymentMethod: { last4: '4242', brand: 'visa' },
    });
    expect(order.status).toBe('paid');
    expect(order.items).toHaveLength(1);
    expect(order.total.amount).toBe(quote.total.amount);

    const fetched = await api.me.order(order.id);
    expect(fetched.id).toBe(order.id);
    expect(fetched).not.toHaveProperty('commission');
    expect(order).not.toHaveProperty('commission');
    const vendors = await api.catalog.vendors({ pageSize: 1 });
    expect(vendors.data).toHaveLength(1);
    expect(vendors.data[0]).not.toHaveProperty('commissionRate');

    const mine = await api.me.orders();
    expect(mine.data.some((o) => o.id === order.id)).toBe(true);

    const paid = await api.me.orders({ status: 'paid' });
    expect(paid.data.length).toBeGreaterThan(0);
    expect(paid.data.every((o) => o.status === 'paid')).toBe(true);
    expect(paid.data.some((o) => o.id === order.id)).toBe(true);
  });

  it('uses live offer and checkout versions, server totals, and a stable order key', async () => {
    const offerId = '10000000-0000-4000-8000-000000000001';
    const reservationId = '10000000-0000-4000-8000-000000000002';
    const orderId = '10000000-0000-4000-8000-000000000003';
    const idempotencyKey = '10000000-0000-4000-8000-000000000004';
    server.use(
      http.get(`${BASE}/catalog/offers/${offerId}/availability`, () =>
        HttpResponse.json({ offerVersion: 8, canHold: true, availableQuantity: 2 }),
      ),
      http.post(`${BASE}/reservations`, async ({ request }) => {
        expect(await request.json()).toEqual({ offerId, quantity: 1, expectedOfferVersion: 8 });
        return HttpResponse.json({ id: reservationId });
      }),
      http.get(`${BASE}/reservations/${reservationId}/checkout`, () =>
        HttpResponse.json({
          checkoutTermsVersion: 6,
          subtotalMinor: '10001',
          taxMinor: '750',
          deliveryFeeMinor: '125',
          totalMinor: '10876',
          currency: 'NGN',
        }),
      ),
      http.post(`${BASE}/orders`, async ({ request }) => {
        expect(request.headers.get('idempotency-key')).toBe(idempotencyKey);
        expect(await request.json()).toEqual({
          reservationId,
          expectedCheckoutTermsVersion: 6,
          expectedTotalMinor: '10876',
          currency: 'NGN',
          shippingAddress,
        });
        return HttpResponse.json({
          id: orderId,
          status: 'PENDING_PAYMENT',
          totalMinor: '10876',
          currency: 'NGN',
          shippingAddress,
        });
      }),
      http.post(`${BASE}/orders/${orderId}/payment`, () =>
        HttpResponse.json({
          orderId,
          reference: 'mitdrone-order',
          authorizationUrl: 'https://checkout.paystack.com/session',
        }),
      ),
      http.post(`${BASE}/orders/${orderId}/payment/verify`, () =>
        HttpResponse.json({
          orderId,
          reference: 'mitdrone-order',
          status: 'SUCCEEDED',
          amountMinor: '10876',
          currency: 'NGN',
        }),
      ),
    );
    const items = [{ productId: offerId, quantity: 1 }];
    const quote = await api.checkout.quote({ items, live: true });
    expect(quote.total.amount).toBe(10876);
    expect(quote.shipping.amount).toBe(125);
    const request = {
      items,
      shippingAddress,
      paymentIntentId: reservationId,
      reservationId,
      expectedCheckoutTermsVersion: quote.expectedCheckoutTermsVersion,
      expectedTotalMinor: quote.expectedTotalMinor,
      currency: quote.currency,
      idempotencyKey,
    };
    const order = await api.checkout.confirm(request);
    expect(order).toMatchObject({ id: orderId, status: 'pending', total: { amount: 10876 } });
    expect(await api.checkout.confirm(request)).toMatchObject({ id: orderId });
    expect(await api.backend.orders.initializePayment(orderId)).toMatchObject({
      reference: 'mitdrone-order',
    });
    expect(await api.backend.orders.verifyPayment(orderId)).toMatchObject({ status: 'SUCCEEDED' });
    await expect(
      api.checkout.quote({ items: [...items, ...items], live: true }),
    ).rejects.toMatchObject({ code: 'unsupported_cart' });
  });

  it('declines the 0002 test card before creating an order', async () => {
    await loginAs('ibrahim@mitdrone.test');
    const products = await api.catalog.products({ pageSize: 1 });
    const product = products.data[0]!;
    const items = [{ productId: product.id, quantity: 1 }];
    const quote = await api.checkout.quote({ items });
    await expect(
      api.checkout.confirm({
        items,
        shippingAddress,
        paymentIntentId: quote.reservationIds[0]!,
        reservationId: quote.reservationIds[0]!,
        paymentMethod: { last4: '0002' },
      }),
    ).rejects.toMatchObject({ status: 402, code: 'card_declined' });
  });

  it('404s cleanly for an unknown product slug', async () => {
    await expect(api.catalog.product('no-such-product')).rejects.toMatchObject({
      status: 404,
      code: 'not_found',
    });
  });
});

describe('transformBackendPagination', () => {
  it('handles the live { data, pagination: { hasMore } } shape', () => {
    const page = transformBackendPagination<{ id: string }>({
      data: [{ id: 'a' }, { id: 'b' }],
      pagination: { page: 2, limit: 2, hasMore: true },
    });
    expect(page.data).toHaveLength(2);
    expect(page.meta.page).toBe(2);
    expect(page.meta.pageSize).toBe(2);
    expect(page.meta.total).toBeGreaterThanOrEqual(5);
    expect(page.meta.totalPages).toBeGreaterThanOrEqual(3);

    const last = transformBackendPagination<{ id: string }>({
      data: [{ id: 'c' }],
      pagination: { page: 3, limit: 2, hasMore: false },
    });
    expect(last.meta).toMatchObject({ page: 3, pageSize: 2, total: 5, totalPages: 3 });
  });
});

describe('files presigned upload (R2)', () => {
  it('uploads via create -> PUT -> complete and returns the public URL', async () => {
    await loginAs('ibrahim@mitdrone.test');
    const { result } = renderHook(() => useBackendUploadFile(), { wrapper: wrapper() });
    const file = new File(['fake-png-bytes'], 'drone.png', { type: 'image/png' });

    let uploaded!: { id: string; url: string };
    await act(async () => {
      uploaded = await result.current.mutateAsync({
        file,
        purpose: 'PRODUCT_IMAGE',
        resourceId: '11111111-1111-1111-1111-111111111111',
      });
    });

    expect(uploaded.id).toMatch(/^file_/);
    expect(uploaded.url).toContain('images.mitdrone.example');

    const list = (await api.backend.files.list({
      purpose: 'PRODUCT_IMAGE',
      resourceId: '11111111-1111-1111-1111-111111111111',
    })) as { files: { id: string; status: string }[] };
    expect(list.files.some((f) => f.id === uploaded.id && f.status === 'complete')).toBe(true);
  });
});
