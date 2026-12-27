import { configureApiClient, getQueryClient } from '@mitdrone/sdk';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthController } from './controller';
import { GuestOnly, RequireAuth } from './guards';
import { AuthProvider } from './provider';
import { safeNextPath } from './roles';
import { useAuth } from './use-auth';

import type { Role, User } from '@mitdrone/types';
import type { ReactNode } from 'react';

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({ replace: nav.replace }),
}));

const customer: User = {
  id: 'user-test',
  email: 'buyer@example.test',
  name: 'Test Buyer',
  role: 'customer',
  status: 'active',
  emailVerified: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

let authenticated = false;
beforeEach(() => {
  authenticated = false;
  nav.replace.mockClear();
  configureApiClient({
    baseUrl: 'http://api.test/api/v1',
    getCsrfToken: () => 'test-csrf-token',
    onAuthFailure: undefined,
    fetch: async (input) => {
      const path = new URL(String(input)).pathname;
      if (path.endsWith('/auth/login')) {
        authenticated = true;
        return new Response(null, { status: 204 });
      }
      if (path.endsWith('/auth/logout')) {
        authenticated = false;
        return new Response(null, { status: 204 });
      }
      if (path.endsWith('/auth/session')) {
        if (authenticated) return Response.json({ user: customer });
        return Response.json(
          { error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } },
          { status: 401 },
        );
      }
      return Response.json({}, { status: 200 });
    },
  });
  window.history.replaceState({}, '', '/dashboard?tab=sales');
});

const setup = (allowedRoles?: readonly Role[]) => {
  const controller = new AuthController({ allowedRoles });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider controller={controller}>{children}</AuthProvider>
  );
  return { controller, wrapper };
};

describe('cookie-backed AuthController', () => {
  it('restores as unauthenticated when the session endpoint returns 401', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));
  });

  it('establishes local state after login and clears it after backend logout', async () => {
    const { wrapper } = setup(['customer']);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));
    await act(async () => {
      await result.current.login({ email: customer.email, password: 'a-valid-password' });
    });
    expect(result.current.user?.id).toBe(customer.id);
    const cache = getQueryClient();
    cache.setQueryData(['me', 'orders'], ['private-order']);
    await act(async () => result.current.logout());
    expect(authenticated).toBe(false);
    expect(cache.getQueryData(['me', 'orders'])).toBeUndefined();
    expect(result.current.status).toBe('unauthenticated');
  });

  it('reports failed logout and lets the user retry', async () => {
    authenticated = true;
    const controller = new AuthController();
    await controller.reloadUser();
    configureApiClient({ fetch: async () => new Response(null, { status: 503 }) });
    await expect(controller.logout()).rejects.toMatchObject({ status: 503 });
    expect(controller.getSnapshot().status).toBe('authenticated');
    const requests: string[] = [];
    configureApiClient({
      fetch: async (input) => {
        requests.push(new URL(String(input)).pathname);
        return new Response(null, { status: 204 });
      },
    });
    await controller.logout('all');
    expect(requests).toEqual(['/api/v1/auth/logout-all']);
    expect(controller.getSnapshot().status).toBe('unauthenticated');
  });

  it('uses backend platform roles and scopes organization memberships to the vendor app', async () => {
    configureApiClient({
      fetch: async () =>
        Response.json({
          user: {
            id: customer.id,
            email: customer.email,
            displayName: customer.name,
            platformRole: 'CUSTOMER',
            emailVerifiedAt: customer.createdAt,
          },
          memberships: [
            { role: 'OWNER', organization: { id: 'organization-1', status: 'PENDING' } },
          ],
          csrfToken: 'backend-csrf-token',
        }),
    });
    const marketplace = new AuthController({ allowedRoles: ['customer'] });
    await expect(marketplace.reloadUser()).resolves.toMatchObject({
      role: 'customer',
      name: customer.name,
      emailVerified: true,
    });
    const vendorDashboard = new AuthController({ allowedRoles: ['vendor_owner', 'vendor_staff'] });
    await expect(vendorDashboard.reloadUser()).resolves.toMatchObject({
      role: 'vendor_owner',
      vendorId: 'organization-1',
    });
  });

  it('rejects a user whose role is not permitted in this app', async () => {
    const { wrapper } = setup(['vendor_owner']);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));
    await act(async () => {
      await expect(
        result.current.login({ email: customer.email, password: 'a-valid-password' }),
      ).rejects.toMatchObject({ code: 'wrong_app', status: 403 });
    });
  });
});

describe('guards', () => {
  it('redirects anonymous users to login without duplicating the app base path', async () => {
    window.history.replaceState({}, '', '/seller/dashboard?tab=sales');
    const controller = new AuthController();
    render(
      <AuthProvider controller={controller}>
        <RequireAuth>
          <p>secret</p>
        </RequireAuth>
      </AuthProvider>,
    );
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith('/login?next=%2Fdashboard%3Ftab%3Dsales'),
    );
    expect(screen.queryByText('secret')).toBeNull();
  });

  it('redirects guests with a safe next path after login', async () => {
    window.history.replaceState({}, '', '/login?next=%2Forders');
    const controller = new AuthController();
    await controller.login({ email: customer.email, password: 'a-valid-password' });
    render(
      <AuthProvider controller={controller}>
        <GuestOnly>
          <p>login form</p>
        </GuestOnly>
      </AuthProvider>,
    );
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/orders'));
  });
});

describe('safeNextPath', () => {
  it('blocks external redirects', () => {
    expect(safeNextPath('/orders?x=1')).toBe('/orders?x=1');
    expect(safeNextPath('//evil.test')).toBe('/');
    expect(safeNextPath('https://evil.test')).toBe('/');
    expect(safeNextPath('/\\evil.test', '/home')).toBe('/home');
  });
});
