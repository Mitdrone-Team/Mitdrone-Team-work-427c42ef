'use client';

import { useAuth } from '@mitdrone/auth';
import { api } from '@mitdrone/sdk';
import { useQuery } from '@tanstack/react-query';

export function ListingCommission({ organizationId }: { organizationId: string }) {
  const { user } = useAuth();
  const rate = useQuery({
    queryKey: ['listing-commission', user?.id, organizationId],
    queryFn: () => api.backend.commission.listing(organizationId),
    enabled: Boolean(user && organizationId),
    staleTime: 0,
  });

  if (!organizationId || !user) return null;

  return (
    <div className="bg-muted rounded-md border p-3 text-sm" role="status">
      {rate.isPending
        ? 'Loading the platform commission…'
        : rate.isError
          ? 'The current commission is unavailable. Reload the page to check the rate.'
          : `Platform commission: ${rate.data.rateBasisPoints / 100}% of the item subtotal. The rate in effect when an order is placed applies to that order.`}
    </div>
  );
}
