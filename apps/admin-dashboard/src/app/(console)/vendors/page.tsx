import type { Metadata } from 'next';

import { VendorsTable } from '@/components/vendors/vendors-table';
import { env } from '@/lib/env';


export const metadata: Metadata = { title: 'Vendors' };

export default function VendorsPage() {
  return <VendorsTable useBackend={env.NEXT_PUBLIC_ENABLE_MOCKS === 'false'} />;
}
