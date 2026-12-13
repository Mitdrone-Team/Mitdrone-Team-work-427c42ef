import type { Metadata } from 'next';

import { OrdersTable } from '@/components/orders/orders-table';
import { env } from '@/lib/env';


export const metadata: Metadata = { title: 'Orders' };

export default function OrdersPage() {
  return <OrdersTable useBackend={env.NEXT_PUBLIC_ENABLE_MOCKS === 'false'} />;
}
