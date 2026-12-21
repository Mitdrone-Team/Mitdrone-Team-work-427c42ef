import type { Metadata } from 'next';

import { RentalsComingSoon } from '@/components/services/rentals-coming-soon';

export const metadata: Metadata = { title: 'Rentals' };

export default function RentalsPage() {
  return <RentalsComingSoon />;
}
