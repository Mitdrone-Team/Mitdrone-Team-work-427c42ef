'use client';

import { useAuth } from '@mitdrone/auth';
import { api, isApiError } from '@mitdrone/sdk';
import { Button } from '@mitdrone/ui';
import { formatCurrency } from '@mitdrone/utils';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { CurrencyCode } from '@mitdrone/types';

import { lookupOrderId } from '@/lib/paystack';


type Phase =
  'checking' | 'mapping-missing' | 'signin-required' | 'succeeded' | 'pending' | 'review' | 'error';

interface CheckError {
  status: number;
  message: string;
  retryable: boolean;
}

const TRANSIENT = new Set([0, 429, 500, 502, 503, 504]);

type PaymentPhase = 'SUCCEEDED' | 'REVIEW_REQUIRED' | 'PENDING';

interface NormalizedPayment {
  status: PaymentPhase;
  amountMinor?: string;
  currency?: string;
  orderId: string;
}

function pick(obj: unknown, key: string): unknown {
  return typeof obj === 'object' && obj !== null
    ? (obj as Record<string, unknown>)[key]
    : undefined;
}

/**
 * The payment-verify response body is undocumented in the backend spec, so
 * fields are read defensively (top-level or nested under `payment`/`data`,
 * money as `amountMinor` or an `{ amount, currency }` object).
 */
function normalizePayment(raw: unknown, fallbackOrderId: string): NormalizedPayment {
  const nested = pick(raw, 'payment') ?? pick(raw, 'data') ?? raw;
  const money = pick(nested, 'amount');
  const statusRaw = String(pick(nested, 'status') ?? pick(raw, 'status') ?? '').toUpperCase();
  const status: PaymentPhase =
    statusRaw === 'SUCCEEDED' || statusRaw === 'SUCCESS' || statusRaw === 'PAID'
      ? 'SUCCEEDED'
      : statusRaw === 'REVIEW_REQUIRED'
        ? 'REVIEW_REQUIRED'
        : 'PENDING';
  const amountMinorRaw =
    pick(nested, 'amountMinor') ?? pick(money, 'minor') ?? pick(nested, 'totalMinor');
  const currencyRaw = pick(nested, 'currency') ?? pick(money, 'currency');
  const orderIdRaw = pick(nested, 'orderId') ?? pick(raw, 'orderId');
  return {
    status,
    amountMinor: amountMinorRaw === undefined ? undefined : String(amountMinorRaw),
    currency: typeof currencyRaw === 'string' ? currencyRaw : undefined,
    orderId: typeof orderIdRaw === 'string' && orderIdRaw ? orderIdRaw : fallbackOrderId,
  };
}

function formatAmount(payment: NormalizedPayment): string | undefined {
  if (payment.amountMinor === undefined) return undefined;
  const minor = Number(payment.amountMinor);
  if (!Number.isFinite(minor)) return undefined;
  return formatCurrency(minor, (payment.currency ?? 'NGN') as CurrencyCode);
}

export function PaymentComplete() {
  const params = useSearchParams();
  const reference = params.get('reference') || params.get('trxref');
  const orderId = params.get('orderId') || lookupOrderId(reference);
  const { restore } = useAuth();

  const [phase, setPhase] = useState<Phase>('checking');
  const [payment, setPayment] = useState<NormalizedPayment>();
  const [error, setError] = useState<CheckError>();
  const running = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const runCheck = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setPhase('checking');
    setError(undefined);
    try {
      if (!orderId) {
        setPhase('mapping-missing');
        return;
      }
      // Restore the cookie-backed session and obtain the CSRF token.
      await restore();
      if (reference) {
        const stored = await api.backend.orders.getPayment(orderId);
        if (stored.reference !== reference) {
          setPhase('mapping-missing');
          return;
        }
      }
      const result = await api.backend.orders.verifyPayment(orderId);
      const normalized = normalizePayment(result, orderId);
      setPayment(normalized);
      if (normalized.status === 'SUCCEEDED') setPhase('succeeded');
      else if (normalized.status === 'REVIEW_REQUIRED') setPhase('review');
      else setPhase('pending');
    } catch (e) {
      const status = isApiError(e) ? e.status : 0;
      if (status === 401) {
        setPhase('signin-required');
        return;
      }
      const message = isApiError(e)
        ? e.message
        : 'Unable to verify payment. Check your connection and try again.';
      const retryable = TRANSIENT.has(status);
      setError({ status, message, retryable });
      setPhase('error');
      if (retryable) {
        retryTimer.current = setTimeout(() => void runCheck(), 5000);
      }
    } finally {
      running.current = false;
    }
  }, [restore, orderId, reference]);

  useEffect(() => {
    void runCheck();
    return () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
    // reference is stable for the lifetime of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, reference]);

  const signInHref = `/login?next=${encodeURIComponent(`/payment/complete?${params.toString()}`)}`;

  return (
    <main
      id="main"
      className="bg-background flex min-h-screen items-center justify-center px-4 py-10"
    >
      <div className="bg-card shadow-card w-full max-w-md space-y-6 rounded-2xl border p-6 sm:p-8">
        {phase === 'checking' ? (
          <div className="space-y-3" role="status" aria-live="polite">
            <h1 className="text-xl font-semibold tracking-tight">Checking your payment…</h1>
            <p className="text-muted-foreground text-sm">
              Please wait while we confirm your payment with the provider.
            </p>
          </div>
        ) : null}

        {phase === 'mapping-missing' ? (
          <div className="space-y-4">
            <h1 className="text-xl font-semibold tracking-tight">
              We couldn&apos;t match this payment
            </h1>
            <p className="text-muted-foreground text-sm">
              The reference in this link couldn&apos;t be matched to an order. You can find the
              order in your history and check its payment there.
            </p>
            <Button asChild className="w-full">
              <Link href="/account/orders">Go to order history</Link>
            </Button>
          </div>
        ) : null}

        {phase === 'signin-required' ? (
          <div className="space-y-4">
            <h1 className="text-xl font-semibold tracking-tight">Sign in to check your payment</h1>
            <p className="text-muted-foreground text-sm">
              Your session has expired. Sign in again and we&apos;ll resume checking this order.
            </p>
            <Button asChild className="w-full">
              <Link href={signInHref}>Sign in</Link>
            </Button>
          </div>
        ) : null}

        {phase === 'succeeded' && payment ? (
          <div className="space-y-4">
            <h1 className="text-xl font-semibold tracking-tight">Payment confirmed</h1>
            <p className="text-muted-foreground text-sm">
              We received your payment{formatAmount(payment) ? ` of ${formatAmount(payment)}` : ''}.
              Your order is confirmed.
            </p>
            <Button asChild className="w-full">
              <Link href={`/account/orders/${payment.orderId}`}>View your order</Link>
            </Button>
          </div>
        ) : null}

        {phase === 'pending' && payment ? (
          <div className="space-y-4">
            <h1 className="text-xl font-semibold tracking-tight">Payment not yet confirmed</h1>
            <p className="text-muted-foreground text-sm">
              We haven&apos;t confirmed this payment yet. It may still be processing, or the
              checkout may have been abandoned.
            </p>
            <Button variant="outline" className="w-full" onClick={() => void runCheck()}>
              Check again
            </Button>
            {orderId ? (
              <Button asChild variant="link" className="w-full">
                <Link href={`/account/orders/${orderId}`}>View order</Link>
              </Button>
            ) : null}
          </div>
        ) : null}

        {phase === 'review' ? (
          <div className="space-y-4">
            <h1 className="text-xl font-semibold tracking-tight">Payment requires review</h1>
            <p className="text-muted-foreground text-sm">
              This payment needs to be reviewed by our team before it can be confirmed.
            </p>
            {orderId ? (
              <Button asChild variant="outline" className="w-full">
                <Link href={`/account/orders/${orderId}`}>View order</Link>
              </Button>
            ) : null}
          </div>
        ) : null}

        {phase === 'error' && error ? (
          <div className="space-y-4">
            <h1 className="text-xl font-semibold tracking-tight">
              {error.status === 404
                ? 'Order not found'
                : error.status === 409
                  ? 'Payment verification conflict'
                  : error.status === 403
                    ? 'Unable to verify payment'
                    : 'Unable to verify payment'}
            </h1>
            <p className="text-muted-foreground text-sm">{error.message}</p>
            {error.status === 409 && orderId ? (
              <Button asChild variant="outline" className="w-full">
                <Link href={`/account/orders/${orderId}`}>Refresh order details</Link>
              </Button>
            ) : null}
            {error.retryable || error.status === 409 ? (
              <Button variant="outline" className="w-full" onClick={() => void runCheck()}>
                Check again
              </Button>
            ) : null}
            {orderId ? (
              <Button asChild variant="link" className="w-full">
                <Link href="/account/orders">Go to order history</Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  );
}
