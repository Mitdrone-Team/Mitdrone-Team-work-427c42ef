import type { Metadata } from 'next';

import { PayoutsTable } from '@/components/payouts/payouts-table';

export const metadata: Metadata = { title: 'Payouts' };

export default function PayoutsPage() {
  return <PayoutsTable />;
}
