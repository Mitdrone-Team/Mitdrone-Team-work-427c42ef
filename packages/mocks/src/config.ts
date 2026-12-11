export interface MockConfig {
  /** Simulated network latency in ms, or false to disable (tests). */
  latency: false | { min: number; max: number };
  /** 0..1 chance that any request fails with a 500. */
  errorRate: number;
}

export const mockConfig: MockConfig = { latency: { min: 120, max: 450 }, errorRate: 0 };

export function setMockConfig(partial: Partial<MockConfig>): void {
  Object.assign(mockConfig, partial);
}

/**
 * Mock-only CSRF token. The live spec lists `x-csrf-token` as optional on most
 * operations (required only on logout) and does not document token issuance.
 * In mock mode the auth controller captures this token from the mock
 * login/session responses and the SDK attaches it to mutations. Against the
 * live backend the SDK additionally resolves tokens from `getCsrfToken`
 * configuration or a readable CSRF cookie, and sends without the header when
 * no token exists (the backend then decides).
 */
export const MOCK_CSRF_TOKEN = 'mitdrone-mock-csrf-token';

/**
 * Mock-only signing key. NEXTAUTH_SECRET is read when handlers run on the server, but browser
 * MSW cannot read server-only environment variables and therefore uses this public demo fallback.
 * Mock JWTs are decoded, not trusted for authorization; production auth belongs on the backend.
 */
export const MOCK_JWT_SECRET =
  (typeof process !== 'undefined' && process.env.NEXTAUTH_SECRET) || 'mitdrone-mock-secret';
