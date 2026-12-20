'use client';

import { GuestOnly, useAuth } from '@mitdrone/auth';
import { Skeleton } from '@mitdrone/ui';
import Image from 'next/image';

import type { ReactNode } from 'react';

import { Brand } from '@/components/layout/brand';

const HIGHLIGHTS = [
  'Verified buyer network',
  'Secure, on-time payouts',
  'Manage products and orders in one place',
];

function Check() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="mt-0.5 size-4 shrink-0"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 10.5 8 14.5 16 6" />
    </svg>
  );
}

export function AuthShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return (
    <main id="main" className="bg-background flex min-h-screen">
      <section className="flex flex-1 flex-col">
        <div className="p-6 lg:hidden">
          <Brand />
        </div>
        <div className="flex flex-1 items-center justify-center px-4 py-10">
          <div className="bg-card shadow-card w-full max-w-md space-y-6 rounded-2xl border p-6 sm:p-8">
            <GuestOnly
              redirectTo={user?.role === 'customer' ? '/application' : '/dashboard'}
              fallback={<Skeleton className="h-64 w-full" />}
            >
              {children}
            </GuestOnly>
          </div>
        </div>
      </section>
      <aside className="bg-primary text-primary-foreground hidden w-[45%] flex-col justify-center gap-8 p-12 lg:flex">
        <div className="bg-card shadow-pop inline-flex w-fit rounded-2xl p-6">
          <Image
            src="/seller/MT Logo.png"
            alt="Mitdrone"
            width={160}
            height={160}
            className="size-40 object-contain"
            priority
          />
        </div>
        <div className="space-y-4">
          <h2 className="text-3xl font-semibold tracking-tight">
            Sell drones and gear to verified buyers.
          </h2>
          <ul className="space-y-2 text-sm opacity-90">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </main>
  );
}
