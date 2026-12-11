import type { Metadata } from 'next';

import { VerifyEmailForm } from '@/components/auth/token-action-forms';


export const metadata: Metadata = { title: 'Verify email', robots: { index: false } };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <VerifyEmailForm next={next} />;
}
