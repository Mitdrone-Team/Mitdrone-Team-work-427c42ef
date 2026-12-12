import type { Metadata } from 'next';

import { OrderDetail } from '@/components/orders/order-detail';
import { env } from '@/lib/env';


export const metadata: Metadata = { title: 'Order details' };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <OrderDetail id={(await params).id} useBackend={env.NEXT_PUBLIC_ENABLE_MOCKS === 'false'} />
  );
}
