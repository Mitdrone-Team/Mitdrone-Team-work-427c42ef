'use client';

import { useAuth } from '@mitdrone/auth';
import { api, getErrorMessage, keys } from '@mitdrone/sdk';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  PageHeader,
  Skeleton,
} from '@mitdrone/ui';
import { useQuery } from '@tanstack/react-query';

import { useVendorActions } from './vendor-actions';

const statusLabels = {
  PENDING: 'Pending review',
  VERIFIED: 'Approved',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
  MORE_INFORMATION_REQUIRED: 'More information required',
};

export function VendorApplicationDetail({ id }: { id: string }) {
  const { can, user } = useAuth();
  const actions = useVendorActions(true);
  const query = useQuery({
    queryKey: keys.backendOrgReview('detail', id),
    queryFn: () => api.backend.orgReview.detail(id),
  });
  if (query.isPending) return <Skeleton className="h-40 w-full" />;
  if (query.isError)
    return (
      <ErrorState description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
    );

  const record = query.data;
  const canReview = can('admin.write') || user?.role === 'support';
  return (
    <>
      <PageHeader
        title={record.name}
        description={statusLabels[record.status]}
        actions={
          record.status === 'PENDING' && canReview ? (
            <>
              <Button onClick={() => actions.request('approve', record)}>Approve</Button>
              <Button variant="outline" onClick={() => actions.request('reject', record)}>
                Reject
              </Button>
            </>
          ) : record.status === 'VERIFIED' && can('admin.write') ? (
            <Button variant="outline" onClick={() => actions.request('suspend', record)}>
              Suspend
            </Button>
          ) : null
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>
            {record.application?.kind === 'SERVICE_PROVIDER'
              ? 'Service provider application'
              : 'Vendor application'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {record.businessEmail ? <p>{record.businessEmail}</p> : null}
          {record.phone ? <p>{record.phone}</p> : null}
          {record.description ? <p>{record.description}</p> : null}
          {record.reviewReason ? <p>Review reason: {record.reviewReason}</p> : null}
          <dl className="space-y-3">
            {Object.entries(record.application?.details ?? {}).map(([field, value]) =>
              value ? (
                <div key={field}>
                  <dt className="font-medium first-letter:uppercase">
                    {field.replace(/([A-Z])/g, ' $1').toLowerCase()}
                  </dt>
                  <dd className="text-muted-foreground">
                    {Array.isArray(value) ? value.join(', ') : value}
                  </dd>
                </div>
              ) : null,
            )}
          </dl>
        </CardContent>
      </Card>
      {actions.dialogs}
    </>
  );
}
