'use client';

import { useAuth } from '@mitdrone/auth';
import {
  api,
  getErrorMessage,
  isApiError,
  isMockStripeKey,
  useAddAddress,
  useAddresses,
  useCartQuote,
  useConfirmCheckout,
} from '@mitdrone/sdk';
import { generateIdempotencyKey } from '@mitdrone/types';
import { Button, EmptyState, RadioGroup, RadioGroupItem, Skeleton, cn } from '@mitdrone/ui';
import { formatCurrency } from '@mitdrone/utils';
import { ShoppingCart } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';

import { AddressForm } from './address-form';
import { MockCardForm } from './mock-card-form';

import type { PaymentMethodInput } from './payment-types';
import type { AddressInput } from '@mitdrone/types';

import { OrderSummary } from '@/components/cart/order-summary';
import { env } from '@/lib/env';
import { redirectToPaystack } from '@/lib/paystack';
import { useCartStore } from '@/stores/cart';
import { useUiStore } from '@/stores/ui';

const StripeCardForm = dynamic(() => import('./stripe-card-form'), {
  ssr: false,
  loading: () => <Skeleton className="h-24 w-full" />,
});

const NEW = '__new__';
const STEPS = ['Shipping', 'Payment'] as const;

export function CheckoutFlow() {
  const router = useRouter();
  const { user } = useAuth();
  const lines = useCartStore((s) => s.lines);
  const hydrated = useCartStore((s) => s.hydrated);
  const mock = env.NEXT_PUBLIC_ENABLE_MOCKS === 'true';
  const paystack = !mock && env.NEXT_PUBLIC_PAYSTACK_ENABLED === 'true';
  const coupon = useUiStore((s) => (mock ? s.couponCode : ''));
  const addresses = useAddresses({ enabled: mock });
  const addAddress = useAddAddress();
  const confirm = useConfirmCheckout();
  const [step, setStep] = useState<0 | 1>(0);
  const [choice, setChoice] = useState<string>();
  const [shipping, setShipping] = useState<AddressInput>();
  const [error, setError] = useState<{ message: string; stock: boolean; expired?: boolean }>();

  const [submitting, setSubmitting] = useState(false);
  const attempt = useRef<{ reservationId: string; key: string; orderId?: string } | undefined>(
    undefined,
  );
  const inFlight = useRef(false);

  const items = lines.map((l) => ({
    productId: l.productId,
    ...(l.variantId ? { variantId: l.variantId } : {}),
    quantity: l.quantity,
  }));
  const quote = useCartQuote(
    { items, live: !mock, ...(coupon ? { couponCode: coupon } : {}) },
    { enabled: hydrated && (mock || (paystack && step === 1)) },
  );

  if (!hydrated) return <Skeleton className="h-96 w-full" />;
  if (lines.length === 0) {
    return (
      <EmptyState
        icon={ShoppingCart}
        title="Your cart is empty"
        description="Add something to your cart to check out."
        action={
          <Button asChild>
            <Link href="/products">Start shopping</Link>
          </Button>
        }
      />
    );
  }

  if (!mock && (!paystack || items.length !== 1 || items[0]?.variantId)) {
    return (
      <EmptyState
        icon={ShoppingCart}
        title={paystack ? 'Check out one offer at a time' : 'Online checkout is unavailable'}
        description={
          paystack
            ? 'Keep one offer without variants in your cart to continue.'
            : 'Please try again later.'
        }
        action={
          <Button asChild>
            <Link href="/cart">Review your cart</Link>
          </Button>
        }
      />
    );
  }

  const saved = addresses.data ?? [];
  const selected = choice ?? saved.find((a) => a.isDefault)?.id ?? saved[0]?.id ?? NEW;
  const useStripe = !isMockStripeKey(env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);

  function useSaved() {
    const a = saved.find((x) => x.id === selected);
    if (!a) return;
    setShipping({
      fullName: a.fullName,
      phone: a.phone,
      line1: a.line1,
      ...(a.line2 ? { line2: a.line2 } : {}),
      city: a.city,
      state: a.state,
      ...(a.postalCode ? { postalCode: a.postalCode } : {}),
      country: a.country,
    });
    setStep(1);
  }

  async function pay(method?: PaymentMethodInput) {
    if (!shipping || inFlight.current || (!mock && !paystack)) return;
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      // Use the exact backend total for live orders. Demo quotes use a legacy scale.
      if (
        paystack &&
        !attempt.current &&
        quote.data?.expiresAt &&
        Date.parse(quote.data.expiresAt) <= Date.now()
      ) {
        setError({
          message: 'Your reservation expired. Refresh the quote to continue.',
          stock: false,
          expired: true,
        });
        return;
      }
      const reservationIds = quote.data?.reservationIds ?? [];
      if (reservationIds.length === 0 || !quote.data) {
        throw new Error('Your cart quote is unavailable. Please review your cart and try again.');
      }
      const reservationId = reservationIds[0]!;
      if (attempt.current?.reservationId !== reservationId) {
        attempt.current = { reservationId, key: generateIdempotencyKey() };
      }
      const current = attempt.current;
      const orderId =
        current.orderId ??
        (
          await confirm.mutateAsync({
            items,
            shippingAddress: shipping,
            paymentIntentId: reservationId,
            reservationId,
            reservationIds,
            expectedTotalMinor:
              quote.data.expectedTotalMinor ?? String(Math.round(quote.data.total.amount * 100)),
            expectedCheckoutTermsVersion: quote.data.expectedCheckoutTermsVersion,
            currency: quote.data.currency,
            idempotencyKey: current.key,
            paymentMethod: method,
            ...(coupon ? { couponCode: coupon } : {}),
          })
        ).id;
      current.orderId = orderId;
      if (paystack) {
        // If initialization fails, the existing order is available for retry.
        const payment = await api.backend.orders.initializePayment(orderId);
        redirectToPaystack(payment, orderId);
      }
      useCartStore.getState().clear();
      useUiStore.getState().setCouponCode('');
      if (!paystack) router.replace(`/account/orders/${orderId}?placed=1`);
    } catch (e) {
      setError({
        message: getErrorMessage(e),
        stock: isApiError(e) && e.code === 'insufficient_stock',
        expired: !attempt.current?.orderId && isApiError(e) && e.code === 'HOLD_EXPIRED',
      });
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  const busy = submitting || confirm.isPending;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
      <div className="space-y-6">
        <ol className="flex gap-2 text-sm" aria-label="Checkout steps">
          {STEPS.map((label, i) => (
            <li
              key={label}
              aria-current={step === i ? 'step' : undefined}
              className={cn(
                'flex items-center gap-2 rounded-full border px-3 py-1',
                step === i
                  ? 'border-primary bg-accent text-accent-foreground font-medium'
                  : 'text-muted-foreground',
              )}
            >
              <span className="bg-primary/10 flex size-5 items-center justify-center rounded-full text-xs">
                {i + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>
        {step === 0 ? (
          <section aria-labelledby="ship-h" className="bg-card space-y-5 rounded-xl border p-5">
            <h2 id="ship-h" className="text-xl font-semibold">
              Shipping address
            </h2>
            {mock && addresses.isPending ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <RadioGroup value={selected} onValueChange={setChoice} aria-label="Choose an address">
                {saved.map((a) => (
                  <label
                    key={a.id}
                    className={cn(
                      'flex cursor-pointer gap-3 rounded-lg border p-4',
                      selected === a.id && 'border-primary bg-accent/40',
                    )}
                  >
                    <RadioGroupItem value={a.id} className="mt-1" />
                    <span className="text-sm">
                      <span className="block font-medium">
                        {a.fullName} {a.label ? `· ${a.label}` : ''}
                      </span>
                      <span className="text-muted-foreground block">
                        {a.line1}, {a.city}, {a.state}
                      </span>
                      <span className="text-muted-foreground block">{a.phone}</span>
                    </span>
                  </label>
                ))}
                <label
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-lg border p-4 text-sm font-medium',
                    selected === NEW && 'border-primary bg-accent/40',
                  )}
                >
                  <RadioGroupItem value={NEW} />
                  Use a new address
                </label>
              </RadioGroup>
            )}
            {selected === NEW ? (
              <AddressForm
                defaultName={user?.name ?? ''}
                submitLabel="Continue to payment"
                allowSave={mock}
                onSubmit={async (address, save) => {
                  if (save) await addAddress.mutateAsync(address).catch(() => undefined);
                  setShipping(address);
                  setStep(1);
                }}
              />
            ) : (
              <Button size="lg" onClick={useSaved}>
                Continue to payment
              </Button>
            )}
          </section>
        ) : (
          <section aria-labelledby="pay-h" className="bg-card space-y-5 rounded-xl border p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 id="pay-h" className="text-xl font-semibold">
                Payment
              </h2>
              <Button
                variant="link"
                className="h-auto p-0"
                disabled={busy || Boolean(paystack && attempt.current)}
                onClick={() => setStep(0)}
              >
                Change address
              </Button>
            </div>
            {shipping ? (
              <p className="text-muted-foreground text-sm">
                Delivering to <strong className="text-foreground">{shipping.fullName}</strong>,{' '}
                {shipping.line1}, {shipping.city}, {shipping.state}
              </p>
            ) : null}
            {error ? (
              <div
                role="alert"
                className="border-destructive/30 bg-destructive/5 space-y-2 rounded-lg border p-4 text-sm"
              >
                <p className="text-destructive font-medium">{error.message}</p>
                {error.stock ? (
                  <Button asChild variant="outline" size="sm">
                    <Link href="/cart">Review your cart</Link>
                  </Button>
                ) : null}
              </div>
            ) : null}
            {paystack ? (
              <>
                <Button
                  size="lg"
                  loading={busy}
                  disabled={!quote.data || quote.isFetching || Boolean(error?.expired)}
                  onClick={() => void pay()}
                >
                  Continue to Paystack
                  {quote.data
                    ? ` · ${formatCurrency(quote.data.total.amount, quote.data.currency)}`
                    : ''}
                </Button>
                {attempt.current?.orderId && error ? (
                  <Button asChild variant="link">
                    <Link href={`/account/orders/${attempt.current.orderId}`}>
                      View pending order
                    </Link>
                  </Button>
                ) : null}
                {quote.isError || error?.expired ? (
                  <Button
                    variant="outline"
                    disabled={quote.isFetching}
                    onClick={async () => {
                      const refreshed = await quote.refetch();
                      if (refreshed.isSuccess) setError(undefined);
                    }}
                  >
                    Refresh checkout quote
                  </Button>
                ) : null}
              </>
            ) : useStripe ? (
              <StripeCardForm
                onSubmit={pay}
                busy={busy}
                label={`Pay ${quote.data ? formatCurrency(quote.data.total.amount) : ''}`}
              />
            ) : (
              <MockCardForm
                onSubmit={pay}
                busy={busy}
                label={`Pay ${quote.data ? formatCurrency(quote.data.total.amount) : ''}`}
              />
            )}
          </section>
        )}
      </div>
      <aside
        className="bg-card shadow-soft h-fit space-y-5 rounded-xl border p-5"
        aria-label="Order summary"
      >
        <h2 className="text-lg font-semibold">Order summary</h2>
        <ul className="space-y-3">
          {lines.map((l) => (
            <li key={l.key} className="flex gap-3 text-sm">
              <span className="bg-muted relative size-14 shrink-0 overflow-hidden rounded-md">
                {l.imageUrl ? (
                  <Image src={l.imageUrl} alt="" fill sizes="56px" className="object-cover" />
                ) : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2">{l.title}</span>
                <span className="text-muted-foreground">Qty {l.quantity}</span>
              </span>
              <span className="font-medium">{formatCurrency(l.unitPrice.amount * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <OrderSummary
          quote={quote.data}
          isLoading={quote.isFetching}
          error={quote.error}
          live={paystack}
        />
        <Button asChild variant="link" className="w-full">
          <Link href="/cart">Edit cart</Link>
        </Button>
      </aside>
    </div>
  );
}
