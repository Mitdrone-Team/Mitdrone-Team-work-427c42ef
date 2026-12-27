import {
  api,
  ApiClientError,
  configureApiClient,
  getQueryClient,
  isApiError,
  type ClientConfig,
} from '@mitdrone/sdk';

import type { LoginRequest, RegisterRequest, Role, User } from '@mitdrone/types';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';
export interface AuthState {
  status: AuthStatus;
  user: User | null;
  /** True while the initial session restoration is in flight. */
  isRestoring: boolean;
}

export interface AuthControllerOptions {
  /** Namespace for mock-only Web Storage keys (e.g. the mirrored access token). */
  storageKey?: string;
  /** Enables the mock server's in-memory bearer token compatibility. Never enable for production. */
  mockMode?: boolean;
  /** Roles allowed to sign in to this app. */
  allowedRoles?: readonly Role[];
  /** Called when the backend session is no longer valid. */
  onSessionExpired?: () => void;
}

const SERVER_STATE: AuthState = { status: 'loading', user: null, isRestoring: true };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isUser(value: unknown): value is User {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.email === 'string' &&
    typeof value.name === 'string' &&
    typeof value.role === 'string' &&
    typeof value.status === 'string' &&
    typeof value.emailVerified === 'boolean'
  );
}

/** Extract a CSRF token from an auth response payload, if the backend includes one. */
function extractCsrfToken(payload: unknown): string | null {
  if (!isRecord(payload)) return null;
  const candidate =
    typeof payload.csrfToken === 'string'
      ? payload.csrfToken
      : isRecord(payload.session) && typeof payload.session.csrfToken === 'string'
        ? payload.session.csrfToken
        : null;
  return candidate || null;
}

function sessionUser(payload: unknown, allowedRoles?: readonly Role[]): User {
  const candidate = isRecord(payload) && 'user' in payload ? payload.user : payload;
  if (isUser(candidate)) return candidate;
  if (
    isRecord(candidate) &&
    typeof candidate.id === 'string' &&
    typeof candidate.email === 'string' &&
    typeof candidate.displayName === 'string' &&
    typeof candidate.emailVerifiedAt === 'string' &&
    (candidate.platformRole === 'CUSTOMER' ||
      candidate.platformRole === 'REVIEWER' ||
      candidate.platformRole === 'ADMIN')
  ) {
    let role: Role =
      candidate.platformRole === 'ADMIN'
        ? 'admin'
        : candidate.platformRole === 'REVIEWER'
          ? 'support'
          : 'customer';
    let vendorId: string | undefined;
    if (
      role === 'customer' &&
      allowedRoles?.some((r) => r === 'vendor_owner' || r === 'vendor_staff')
    ) {
      const memberships: unknown[] =
        isRecord(payload) && Array.isArray(payload.memberships) ? payload.memberships : [];
      for (const membership of memberships) {
        if (
          !isRecord(membership) ||
          !isRecord(membership.organization) ||
          typeof membership.organization.id !== 'string'
        )
          continue;
        const membershipRole = membership.role === 'OWNER' ? 'vendor_owner' : 'vendor_staff';
        if (!allowedRoles.includes(membershipRole)) continue;
        role = membershipRole;
        vendorId = membership.organization.id;
        break;
      }
    }
    return {
      id: candidate.id,
      email: candidate.email,
      name: candidate.displayName,
      role,
      vendorId,
      phone: typeof candidate.phone === 'string' ? candidate.phone : undefined,
      status: 'active',
      emailVerified: true,
      createdAt:
        typeof candidate.createdAt === 'string' ? candidate.createdAt : candidate.emailVerifiedAt,
      updatedAt:
        typeof candidate.updatedAt === 'string' ? candidate.updatedAt : candidate.emailVerifiedAt,
    };
  }
  throw new ApiClientError({
    status: 502,
    code: 'invalid_session_response',
    message: 'The backend session response does not contain a supported user record.',
  });
}

/** Cookie-backed session manager. The HTTP-only session cookie is never read by JavaScript. */
export class AuthController {
  private state: AuthState = { status: 'loading', user: null, isRestoring: true };
  private listeners = new Set<() => void>();
  private readonly allowedRoles: readonly Role[] | undefined;
  private readonly onSessionExpired: (() => void) | undefined;
  private readonly mockMode: boolean;
  private readonly storageKey: string;
  private mockAccessToken: string | null = null;
  private csrfToken: string | null = null;
  private restoring: Promise<void> | null = null;

  constructor(options: AuthControllerOptions = {}) {
    this.allowedRoles = options.allowedRoles;
    this.onSessionExpired = options.onSessionExpired;
    this.mockMode = options.mockMode ?? false;
    this.storageKey = options.storageKey ?? 'mitdrone.auth';
  }

  /** Mock-only: the in-memory access token is mirrored to localStorage so the session survives a
   * full page reload in apps that call the mock fetch handler directly (dashboards). Production
   * uses an httpOnly cookie and never touches Web Storage. */
  private get mockAccessStorageKey(): string {
    return `${this.storageKey}.mockAccess`;
  }

  private persistMockToken(): void {
    if (!this.mockMode || typeof window === 'undefined') return;
    try {
      if (this.mockAccessToken)
        window.localStorage.setItem(this.mockAccessStorageKey, this.mockAccessToken);
      else window.localStorage.removeItem(this.mockAccessStorageKey);
    } catch {
      // Storage can be unavailable (private mode, quota); the session still works in memory.
    }
  }

  private hydrateMockToken(): void {
    if (!this.mockMode || typeof window === 'undefined') return;
    try {
      const stored = window.localStorage.getItem(this.mockAccessStorageKey);
      if (stored && !this.mockAccessToken) this.mockAccessToken = stored;
    } catch {
      // Ignore unreadable storage; restore falls back to the cookie/401 path.
    }
  }

  bindApiClient(): void {
    const config: Partial<ClientConfig> = {
      onAuthFailure: () => this.expire(),
      ...(this.mockMode ? { getAccessToken: () => this.mockAccessToken } : {}),
    };
    // Only override getCsrfToken once the backend has issued one. Before that,
    // any previously configured value (e.g. in tests) is preserved.
    if (this.csrfToken) {
      config.getCsrfToken = () => this.csrfToken;
    }
    configureApiClient(config);
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getSnapshot = (): AuthState => this.state;
  getServerSnapshot = (): AuthState => SERVER_STATE;

  attach = (): void => undefined;
  detach = (): void => undefined;

  restore = (): Promise<void> => {
    this.restoring ??= (async () => {
      this.setState({ ...this.state, isRestoring: true });
      this.hydrateMockToken();
      try {
        await this.reloadUser();
      } catch (error) {
        if (isApiError(error) && error.status === 401) {
          this.setUnauthenticated();
          return;
        }
        this.setUnauthenticated();
        if (isApiError(error) && error.status !== 0) throw error;
      } finally {
        this.setState({ ...this.state, isRestoring: false });
      }
    })();
    return this.restoring;
  };

  login = async (credentials: LoginRequest): Promise<User> => {
    // Wait for any in-flight restoration to complete before issuing a new login,
    // so concurrent initialization cannot race with the login mutation.
    if (this.restoring) await this.restoring;
    const response = await api.auth.login(credentials);
    if (isRecord(response)) {
      const token = extractCsrfToken(response);
      if (token) {
        this.csrfToken = token;
        configureApiClient({ getCsrfToken: () => this.csrfToken });
      }
    }
    if (this.mockMode && isRecord(response) && isRecord(response.tokens)) {
      this.mockAccessToken =
        typeof response.tokens.accessToken === 'string' ? response.tokens.accessToken : null;
      configureApiClient({ getAccessToken: () => this.mockAccessToken });
      this.persistMockToken();
    }
    return this.reloadUser();
  };

  register = async (input: RegisterRequest): Promise<void> => {
    await api.auth.register(input);
  };

  logout = async (scope: 'current' | 'all' = 'current'): Promise<void> => {
    try {
      if (scope === 'all') await api.auth.logoutAll();
      else await api.auth.logout();
    } catch (error) {
      // A missing session confirms local sign-out only for the current device.
      if (scope === 'all' || !isApiError(error) || error.status !== 401) throw error;
    }
    this.mockAccessToken = null;
    this.persistMockToken();
    const hadToken = this.csrfToken !== null;
    this.csrfToken = null;
    configureApiClient({
      getAccessToken: undefined,
      ...(hadToken ? { getCsrfToken: () => null } : {}),
    });
    this.setUnauthenticated();
  };

  reloadUser = async (): Promise<User> => {
    try {
      const response = await api.auth.session();
      if (isRecord(response)) {
        const token = extractCsrfToken(response);
        if (token) {
          this.csrfToken = token;
          configureApiClient({ getCsrfToken: () => this.csrfToken });
        }
      }
      const user = sessionUser(response, this.allowedRoles);
      this.assertAllowed(user);
      this.setState({ status: 'authenticated', user, isRestoring: false });
      return user;
    } catch (error) {
      if (isApiError(error) && error.status === 401) this.expire();
      throw error;
    }
  };

  private assertAllowed(user: User): void {
    if (this.allowedRoles && !this.allowedRoles.includes(user.role)) {
      throw new ApiClientError({
        status: 403,
        code: 'wrong_app',
        message: 'This account cannot sign in here. Use the right app for your account type.',
      });
    }
  }

  private expire(): void {
    const wasAuthenticated = this.state.status === 'authenticated';
    this.csrfToken = null;
    this.mockAccessToken = null;
    this.persistMockToken();
    this.setUnauthenticated();
    if (wasAuthenticated) this.onSessionExpired?.();
  }

  private setUnauthenticated(): void {
    this.setState({ status: 'unauthenticated', user: null, isRestoring: false });
  }

  private setState(next: AuthState): void {
    if (
      this.state.status === next.status &&
      this.state.user === next.user &&
      this.state.isRestoring === next.isRestoring
    )
      return;
    // The browser query client outlives account changes and client-side navigation.
    if (this.state.user && this.state.user.id !== next.user?.id) getQueryClient().clear();
    this.state = next;
    this.listeners.forEach((listener) => listener());
  }
}
