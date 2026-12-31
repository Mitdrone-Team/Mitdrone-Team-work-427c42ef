'use client';

import { useAuth } from '@mitdrone/auth';
import { api, getErrorMessage, keys, useBackendFiles, useBackendFileDownload } from '@mitdrone/sdk';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  PageHeader,
  Skeleton,
  toast,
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
      <ReviewDocuments id={record.id} />
      {actions.dialogs}
    </>
  );
}

function ReviewDocuments({ id }: { id: string }) {
  const files = useBackendFiles({ purpose: 'ORGANIZATION_DOCUMENT', resourceId: id, limit: 100 });
  const download = useBackendFileDownload();
  if (files.isPending) return <Skeleton className="h-16 w-full" />;
  if (files.isError)
    return (
      <ErrorState description={getErrorMessage(files.error)} onRetry={() => files.refetch()} />
    );
  const rows = files.data as { id: string; fileName: string; status: string }[];
  async function open(fileId: string) {
    try {
      const result = (await download.mutateAsync(fileId)) as { url: string };
      window.open(result.url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Organization documents</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p>No documents uploaded yet.</p>
        ) : (
          <ul>
            {rows.map((file) => (
              <li key={file.id} className="flex items-center justify-between gap-3 py-2">
                <span>{file.fileName}</span>
                {file.status === 'READY' ? (
                  <Button
                    variant="outline"
                    disabled={download.isPending}
                    onClick={() => void open(file.id)}
                  >
                    Download
                  </Button>
                ) : (
                  <span>{file.status}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
