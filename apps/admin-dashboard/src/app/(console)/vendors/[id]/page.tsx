import type { Metadata } from 'next';

import { VendorApplicationDetail } from '@/components/vendors/vendor-application-detail';
import { VendorDetail } from '@/components/vendors/vendor-detail';
import { env } from '@/lib/env';


export const metadata: Metadata = { title: 'Vendor' };

export default async function VendorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return env.NEXT_PUBLIC_ENABLE_MOCKS === 'false' ? (
    <VendorApplicationDetail id={id} />
  ) : (
    <VendorDetail id={id} />
  );
}
