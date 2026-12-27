import { Suspense } from 'react';

import type { SearchParams } from '@/lib/query';
import type { Metadata } from 'next';

import { ListingSkeleton } from '@/components/listing/listing-skeleton';
import { ProductListing } from '@/components/listing/product-listing';
import { env } from '@/lib/env';

const demo = env.NEXT_PUBLIC_ENABLE_MOCKS === 'true';

export const metadata: Metadata = {
  title: demo ? 'Offers and deals' : 'Sale offers',
  description: demo
    ? 'Deals of the week on drones and accessories.'
    : 'Browse equipment for sale from verified sellers.',
};

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <ProductListing
        searchParams={await searchParams}
        title={demo ? 'Deals of the Week' : 'Sale offers'}
        description={metadata.description ?? undefined}
        fixed={{ listingType: 'sale', ...(demo ? { deal: true } : {}) }}
      />
    </Suspense>
  );
}
