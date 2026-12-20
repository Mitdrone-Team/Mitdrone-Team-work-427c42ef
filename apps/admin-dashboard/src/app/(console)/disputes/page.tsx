import type { Metadata } from 'next';

import { DisputesTable } from '@/components/disputes/disputes-table';

export const metadata: Metadata = { title: 'Disputes' };

export default function DisputesPage() {
  return <DisputesTable />;
}
