'use client';

import { GuestOnly } from '@mitdrone/auth';
import { Skeleton } from '@mitdrone/ui';
import Image from 'next/image';

import type { ReactNode } from 'react';

import { Brand } from '@/components/layout/brand';


export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background min-h-screen">
      <header className="container flex h-20 items-center px-4">
        <Brand compact />
      </header>
      <div className="container grid min-h-[calc(100vh-5rem)] items-center gap-10 py-6 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:py-10">
        <div className="bg-muted relative aspect-[4/3] w-full overflow-hidden rounded-3xl">
          <Image
            src="/seller/MT Logo.png"
            alt="Mitdrone"
            width={160}
            height={160}
            className="size-40 object-contain"
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-contain"
          />
        </div>
        <div className="mx-auto w-full max-w-md py-8">
          <GuestOnly redirectTo="/dashboard" fallback={<Skeleton className="h-64 w-full" />}>
            {children}
          </GuestOnly>
        </div>
      </div>
    </div>
  );
}
