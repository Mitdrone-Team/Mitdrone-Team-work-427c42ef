/**
 * Paystack checkout helpers.
 *
 * Paystack redirects the customer back to `/payment/complete?reference=...`
 * without an order id, so we persist a `reference -> orderId` map in
 * sessionStorage before leaving the site. All payment state remains
 * backend-controlled; this map only correlates the callback to an order.
 */

const STORAGE_KEY = 'mitdrone.paystack.references';

type ReferenceMap = Record<string, string>;

function readMap(): ReferenceMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as ReferenceMap;
    }
  } catch {
    // Storage can be unavailable (private mode, quota); fall back to empty.
  }
  return {};
}

/** Persist the mapping from a Paystack reference to its order id. */
export function saveReferenceMapping(reference: string, orderId: string): void {
  if (typeof window === 'undefined' || !reference || !orderId) return;
  try {
    const map = readMap();
    map[reference] = orderId;
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore; the callback page falls back to order history when missing.
  }
}

/** Recover the order id previously saved for a Paystack reference. */
export function lookupOrderId(reference: string | null | undefined): string | null {
  if (!reference) return null;
  const orderId = readMap()[reference];
  return typeof orderId === 'string' && orderId ? orderId : null;
}

export function redirectToPaystack(
  payment: { reference: string; authorizationUrl: string },
  orderId: string,
) {
  const url = new URL(payment.authorizationUrl);
  if (
    url.origin !== 'https://checkout.paystack.com' ||
    url.username ||
    url.password ||
    !payment.reference
  ) {
    throw new Error('Paystack returned an invalid checkout session.');
  }
  saveReferenceMapping(payment.reference, orderId);
  window.location.assign(url.href);
}
