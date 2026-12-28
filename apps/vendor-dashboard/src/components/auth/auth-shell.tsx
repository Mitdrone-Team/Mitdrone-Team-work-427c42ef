'use client';

import { GuestOnly, useAuth } from '@mitdrone/auth';
import { Skeleton } from '@mitdrone/ui';
import Image from 'next/image';

import type { ReactNode } from 'react';

import { Brand } from '@/components/layout/brand';

export function AuthShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return (
    <div className="bg-background min-h-screen">
      <header className="container flex h-20 items-center px-4">
        <Brand compact logoClassName="size-12" />
      </header>
      <div className="container grid min-h-[calc(100vh-5rem)] items-center gap-10 py-6 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:py-10">
        <div className="bg-muted relative aspect-[4/3] w-full overflow-hidden rounded-3xl">
          <Image
            // Keep this relative so it resolves under /seller locally and at
            // the storefront rewrite, and at / on the standalone Vercel app.
            src="images/branding/vendor-sign-in-image.png"
            alt="Vendor sign in"
            width={600}
            height={400}
            className="size-full object-contain"
            priority
            unoptimized
            sizes="(min-width: 1024px) 50vw, 100vw"
          />
        </div>
        <div className="mx-auto w-full max-w-md py-8">
          <GuestOnly
            redirectTo={user?.role === 'customer' ? '/application' : '/dashboard'}
            fallback={<Skeleton className="h-64 w-full" />}
          >
            {children}
          </GuestOnly>
        </div>
      </div>
    </div>
  );
}
