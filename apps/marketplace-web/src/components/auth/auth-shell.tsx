'use client';

import { GuestOnly } from '@mitdrone/auth';
import { Skeleton } from '@mitdrone/ui';
import Image from 'next/image';

import type { ReactNode } from 'react';

import { Logo } from '@/components/layout/logo';


export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background min-h-screen">
      <header className="container flex h-20 items-center">
        <Logo />
      </header>
      <div className="container grid min-h-[calc(100vh-5rem)] items-center gap-10 py-6 lg:grid-cols-2 lg:gap-16 lg:py-10">
        <div className="bg-muted relative h-[220px] overflow-hidden rounded-3xl lg:h-auto lg:min-h-[620px]">
          <Image
            src="/login image.jpeg"
            alt="Mitdrone login"
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
        </div>
        <div className="mx-auto w-full max-w-md py-8">
          <GuestOnly redirectTo="/shop" fallback={<Skeleton className="h-64 w-full" />}>
            {children}
          </GuestOnly>
        </div>
      </div>
    </div>
  );
}
