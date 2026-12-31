'use client';

import { useAuth } from '@mitdrone/auth';
import { api, getErrorMessage, useAdminVendors, useBackendOrgReviewQueue } from '@mitdrone/sdk';
import {
  Button,
  ConfirmDialog,
  DataTable,
  DataTableColumnHeader,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ErrorState,
  PageHeader,
  ReasonDialog,
  StatusBadge,
  toast,
} from '@mitdrone/ui';
import { formatDate } from '@mitdrone/utils';
import { BadgeCheck, CheckCircle2, MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import {
  ACTION_LABELS,
  availableActions,
  useVendorActions,
  type VendorAction,
  type ReviewTarget,
} from './vendor-actions';

import type { Vendor, VendorStatus, VendorType } from '@mitdrone/types';
import type { ColumnDef } from '@tanstack/react-table';

import { ExportMenu } from '@/components/common/export-menu';
import { FilterBar } from '@/components/common/filter-bar';
import { useUrlState } from '@/lib/url';

const STATUSES: [VendorStatus, string][] = [
  ['pending_review', 'Pending review'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
  ['suspended', 'Suspended'],
  ['draft', 'Draft'],
];
const TYPES: [string, string][] = [
  ['dealer', 'Dealer'],
  ['manufacturer', 'Manufacturer'],
  ['individual_seller', 'Individual seller'],
  ['service_provider', 'Service provider'],
  ['renter', 'Renter'],
];

/** UI status -> backend organization review status. */
const BACKEND_STATUS: Partial<Record<VendorStatus, string>> = {
  pending_review: 'PENDING',
  approved: 'VERIFIED',
  rejected: 'REJECTED',
  suspended: 'SUSPENDED',
  draft: 'MORE_INFORMATION_REQUIRED',
};

function mapBackendOrgStatus(status: unknown): VendorStatus {
  switch (String(status ?? '').toUpperCase()) {
    case 'VERIFIED':
    case 'APPROVED':
      return 'approved';
    case 'REJECTED':
      return 'rejected';
    case 'SUSPENDED':
      return 'suspended';
    case 'MORE_INFORMATION_REQUIRED':
    case 'DRAFT':
      return 'draft';
    default:
      return 'pending_review';
  }
}

function mapBackendOrgKind(kind: unknown, type: unknown): VendorType {
  const k = String(kind ?? type ?? '').toUpperCase();
  if (k === 'SERVICE_PROVIDER') return 'service_provider';
  if (k === 'MANUFACTURER') return 'manufacturer';
  if (k === 'DISTRIBUTOR' || k === 'DEALER') return 'dealer';
  return 'individual_seller';
}

/** Normalize an undocumented backend organization row into the admin `Vendor` shape. */
function normalizeOrg(raw: unknown, i: number): Vendor & ReviewTarget {
  const o = (raw ?? {}) as Record<string, unknown>;
  const createdAt = String(o.createdAt ?? o.insertedAt ?? new Date(0).toISOString());
  const status = mapBackendOrgStatus(o.status);
  const application = o.application as {
    kind?: string;
    details?: { businessType?: string; location?: string };
  } | null;
  const [city, state] = (application?.details?.location ?? '')
    .split(',')
    .map((part) => part.trim());
  return {
    id: String(o.id ?? o.organizationId ?? i),
    version: typeof o.version === 'number' ? o.version : undefined,
    slug: String(o.slug ?? o.id ?? i),
    name: String(o.name ?? o.organizationName ?? 'Unnamed organization'),
    type: mapBackendOrgKind(
      application?.details?.businessType ?? application?.kind ?? o.kind ?? o.type,
      o.businessType,
    ),
    status,
    description: String(o.description ?? ''),
    email: String(o.businessEmail ?? o.email ?? ''),
    city: String(o.city ?? city ?? ''),
    state: String(o.state ?? state ?? ''),
    country: String(o.country ?? 'NG'),
    verified: status === 'approved',
    rating: 0,
    reviewCount: 0,
    productCount: Number(o.productCount ?? 0),
    commissionRate: Number(o.commissionRate ?? 0),
    ownerId: String(o.ownerId ?? o.id ?? i),
    shipping: { handlingDays: 0, regions: [] },
    returnPolicy: '',
    kycStatus:
      status === 'approved'
        ? 'verified'
        : status === 'pending_review'
          ? 'submitted'
          : status === 'draft'
            ? 'in_progress'
            : 'rejected',
    createdAt,
    updatedAt: createdAt,
  };
}

export function VendorsTable({
  useBackend = false,
}: {
  /** When true, fetch organizations from backend endpoints instead of mock admin API. */
  useBackend?: boolean;
}) {
  const { can, user } = useAuth();
  const url = useUrlState();
  const status = url.get('status') as VendorStatus | undefined;
  const type = url.get('type');
  const q = url.get('q');
  const filters = { ...(status ? { status } : {}), ...(type ? { type } : {}), ...(q ? { q } : {}) };
  const vendors = useVendorActions(useBackend);
  const backendStatus = status ? BACKEND_STATUS[status] : undefined;
  const backendKind =
    type === 'service_provider' ? 'SERVICE_PROVIDER' : type ? 'VENDOR' : undefined;
  const backend = useBackendOrgReviewQueue({
    page: url.page,
    limit: 10,
    status: backendStatus ?? 'ALL',
    ...(backendKind ? { kind: backendKind } : {}),
  });
  const mock = useAdminVendors({ page: url.page, pageSize: 10, ...filters }, !useBackend);
  const list = useBackend
    ? (() => {
        const raw = backend.data as unknown as
          | {
              data?: unknown[];
              items?: unknown[];
              organizations?: unknown[];
              meta?: { page?: number; pageSize?: number; total?: number; totalPages?: number };
            }
          | unknown[]
          | undefined;
        const rowsRaw = Array.isArray(raw)
          ? raw
          : (raw?.data ?? raw?.items ?? raw?.organizations ?? []);
        const rows = rowsRaw.map(normalizeOrg);
        const meta = !Array.isArray(raw) ? raw?.meta : undefined;
        return {
          data: {
            data: rows,
            meta: {
              page: meta?.page ?? url.page,
              pageSize: meta?.pageSize ?? 10,
              total: meta?.total ?? rows.length,
              totalPages: meta?.totalPages ?? 1,
            },
          },
          isPending: backend.isPending,
          isError: backend.isError,
          error: backend.error as Error | null,
          refetch: backend.refetch,
        };
      })()
    : mock;
  const [bulk, setBulk] = useState<{ vendors: (Vendor & ReviewTarget)[]; done: () => void }>();
  const write = can('admin.write');
  const review = write || (useBackend && user?.role === 'support');

  const columns = useMemo<ColumnDef<Vendor & ReviewTarget>[]>(
    () => [
      {
        id: 'name',
        accessorFn: (v) => v.name,
        header: ({ column }) => <DataTableColumnHeader column={column} title="Vendor" />,
        cell: ({ row }) => (
          <div className="min-w-[200px]">
            <Link
              href={`/vendors/${row.original.id}`}
              className="flex items-center gap-1 font-medium hover:underline"
            >
              {row.original.name}
              {row.original.verified ? (
                <BadgeCheck className="text-primary size-4" aria-label="Verified" />
              ) : null}
            </Link>
            <p className="text-muted-foreground text-xs">
              {row.original.city}, {row.original.state}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'type',
        header: 'Type',
        cell: ({ row }) => (
          <span className="capitalize">{row.original.type.replace('_', ' ')}</span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'kycStatus',
        header: 'KYC',
        cell: ({ row }) => <StatusBadge status={row.original.kycStatus} />,
      },
      {
        accessorKey: 'productCount',
        header: ({ column }) => <DataTableColumnHeader column={column} title="Products" />,
      },
      {
        id: 'joined',
        accessorFn: (v) => v.createdAt,
        header: ({ column }) => <DataTableColumnHeader column={column} title="Joined" />,
        cell: ({ row }) => (
          <span className="whitespace-nowrap">{formatDate(row.original.createdAt)}</span>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const v = row.original;
          const actions = useBackend
            ? v.status === 'pending_review' && review
              ? (['approve', 'reject'] as const)
              : v.status === 'approved' && write
                ? (['suspend'] as const)
                : []
            : write
              ? availableActions(v)
              : [];
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={`Actions for ${v.name}`}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href={`/vendors/${v.id}`}>View details</Link>
                </DropdownMenuItem>
                {actions.length ? <DropdownMenuSeparator /> : null}
                {actions.map((a: VendorAction) => (
                  <DropdownMenuItem
                    key={a}
                    destructive={a !== 'approve'}
                    onSelect={() => vendors.request(a, v)}
                  >
                    {ACTION_LABELS[a]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [review, useBackend, write, vendors],
  );

  const BulkDialog = useBackend ? ReasonDialog : ConfirmDialog;
  const bulkApproval = {
    open: Boolean(bulk),
    onOpenChange: (open: boolean) => !open && setBulk(undefined),
    title: `Approve ${bulk?.vendors.length ?? 0} vendors?`,
    description: 'Each approval is recorded separately in the audit log.',
    confirmLabel: 'Approve all',
    onConfirm: async (reason?: string) => {
      if (!bulk) return;
      const results = await Promise.allSettled(
        bulk.vendors.map((vendor) => vendors.approve(vendor, reason)),
      );
      const approved = results.filter((result) => result.status === 'fulfilled').length;
      toast[approved === results.length ? 'success' : 'warning'](
        `${approved} of ${results.length} approved`,
      );
      bulk.done();
    },
  };

  if (list.isError)
    return <ErrorState description={getErrorMessage(list.error)} onRetry={() => list.refetch()} />;

  return (
    <>
      <PageHeader
        title="Vendors"
        description="Review applications, verify KYC and manage sellers."
        actions={
          <ExportMenu
            entity="vendors"
            title="Mitdrone vendors"
            fetchData={async () => {
              const all = await api.admin.vendors({ ...filters, pageSize: 100 });
              return {
                headers: ['Name', 'Type', 'Status', 'KYC', 'City', 'State', 'Products', 'Joined'],
                rows: all.data.map((v) => [
                  v.name,
                  v.type,
                  v.status,
                  v.kycStatus,
                  v.city,
                  v.state,
                  v.productCount,
                  formatDate(v.createdAt),
                ]),
              };
            }}
          />
        }
      />
      <DataTable
        columns={columns}
        data={list.data?.data ?? []}
        isLoading={list.isPending}
        searchable={false}
        enableSelection={review}
        getRowId={(v) => v.id}
        emptyTitle="No vendors match these filters"
        serverPagination={{
          page: list.data?.meta.page ?? url.page,
          pageSize: 10,
          total: list.data?.meta.total ?? 0,
          onPageChange: (page) => url.set({ page }),
        }}
        toolbar={
          <FilterBar
            searchPlaceholder="Search name, email or city"
            filters={[
              { param: 'status', label: 'Status', options: STATUSES },
              { param: 'type', label: 'Type', options: TYPES },
            ]}
          />
        }
        bulkActions={(rows, clear) => {
          const pending = rows.filter((r) => r.status === 'pending_review');
          return (
            <Button
              size="sm"
              disabled={pending.length === 0}
              onClick={() => setBulk({ vendors: pending, done: clear })}
            >
              <CheckCircle2 /> Approve {pending.length || ''} pending
            </Button>
          );
        }}
      />
      {vendors.dialogs}
      <BulkDialog {...bulkApproval} />
    </>
  );
}
