import { Suspense } from 'react';

import type { Metadata } from 'next';

import { PaymentComplete } from '@/components/payment/payment-complete';


export const metadata: Metadata = {
  title: 'Checking payment',
  robots: { index: false, follow: false },
};

export default function PaymentCompletePage() {
  return (
    <Suspense
      fallback={
        <main
          id="main"
          className="bg-background flex min-h-screen items-center justify-center px-4 py-10"
        >
          <p className="text-muted-foreground text-sm">Checking your payment…</p>
        </main>
      }
    >
      <PaymentComplete />
    </Suspense>
  );
}
