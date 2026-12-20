import type { Metadata } from 'next';

import { PackingSlips } from '@/components/orders/packing-slips';

export const metadata: Metadata = { title: 'Packing slips' };

export default function PackingSlipsPage() {
  return <PackingSlips />;
}
