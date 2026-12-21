'use client';

import { useAuth } from '@mitdrone/auth';
import { getErrorMessage, useDashboardOrders, useBulkOrders, useVendorOrders } from '@mitdrone/sdk';
import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  DataTable,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  ErrorState,
  Input,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusBadge,
  toast,
  useDebouncedValue,
} from '@mitdrone/ui';
import { formatDateTime, formatMoney, ORDER_STATUS_LABELS } from '@mitdrone/utils';
import {
  CheckCircle2,
  ChevronDown,
  Clock3,
  Filter,
  MapPin,
  Package,
  Printer,
  Search,
  ShoppingCart,
  XCircle,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import type { Order, OrderStatus } from '@mitdrone/types';
import type { ColumnDef } from '@tanstack/react-table';

import { useUrlState } from '@/lib/url';

export function OrdersTable({
  useBackend = false,
}: {
  /** When true, fetch orders from backend endpoints instead of mock seller API. */
  useBackend?: boolean;
}) {
  const { user } = useAuth();
  const v = user?.vendorId;
  const url = useUrlState();
  const [search, setSearch] = useState(url.get('q') ?? '');
  const debounced = useDebouncedValue(search, 350);
  const status = url.get('status');
  useEffect(() => {
    if ((url.get('q') ?? '') !== debounced) url.set({ q: debounced || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to the debounced text
  }, [debounced]);

  const backend = useDashboardOrders(
    { organizationId: v ?? '' },
    { page: url.page, limit: 10 },
    useBackend,
  );
  const mock = useVendorOrders(v, {
    page: url.page,
    pageSize: 10,
    ...(status ? { status: status as OrderStatus } : {}),
    ...(url.get('q') ? { q: url.get('q') as string } : {}),
  });
  const totalSummary = useVendorOrders(v, { page: 1, pageSize: 1 });
  const pendingSummary = useVendorOrders(v, { page: 1, pageSize: 1, status: 'pending' });
  const deliveredSummary = useVendorOrders(v, { page: 1, pageSize: 1, status: 'delivered' });
  const completedSummary = useVendorOrders(v, { page: 1, pageSize: 1, status: 'completed' });
  const cancelledSummary = useVendorOrders(v, { page: 1, pageSize: 1, status: 'cancelled' });
  const orders = useBackend ? backend : mock;
  const [dateRange, setDateRange] = useState('30');
  const [actionableOnly, setActionableOnly] = useState(false);
  const orderRows = orders.data?.data ?? [];
  const cutoff = dateRange === 'all' ? 0 : Date.now() - Number(dateRange) * 24 * 60 * 60 * 1000;
  const visibleOrders = orderRows.filter(
    (order) =>
      (!cutoff || new Date(order.createdAt).getTime() >= cutoff) &&
      (!status || order.status === status) &&
      (!actionableOnly || ['pending', 'paid', 'processing'].includes(order.status)) &&
      (!url.get('q') ||
        `${order.number} ${order.customerName} ${order.customerEmail} ${order.items.map((item) => item.title).join(' ')}`
          .toLowerCase()
          .includes((url.get('q') ?? '').toLowerCase())),
  );
  const bulk = useBulkOrders(v ?? '');
  const [cancelIds, setCancelIds] = useState<{ ids: string[]; done: () => void }>();

  const columns = useMemo<ColumnDef<Order>[]>(
    () => [
      {
        id: 'rowNumber',
        header: '#',
        enableSorting: false,
        cell: ({ row }) => (
          <Link
            href={`/orders/${row.original.id}`}
            className="before:text-foreground relative font-medium text-transparent before:content-[attr(data-row-number)] hover:before:underline"
            aria-label={row.original.number}
            data-row-number={String((url.page - 1) * 10 + row.index + 1).padStart(3, '0')}
          >
            {row.original.number}
          </Link>
        ),
      },
      {
        id: 'details',
        header: 'Order Details',
        accessorFn: (order) => order.items[0]?.title ?? order.number,
        cell: ({ row }) => (
          <div className="flex min-w-[210px] items-center gap-3">
            <span className="bg-muted relative size-12 shrink-0 overflow-hidden rounded-md border">
              {row.original.items[0]?.imageUrl ? (
                <Image
                  src={row.original.items[0].imageUrl}
                  alt=""
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              ) : (
                <Package
                  className="text-muted-foreground absolute inset-0 m-auto size-6"
                  aria-hidden="true"
                />
              )}
            </span>
            <div className="min-w-0">
              <p className="line-clamp-1 font-medium">
                {row.original.items[0]?.title ?? `Order ${row.original.number}`}
              </p>
              <p className="text-muted-foreground text-xs">
                Qty: {row.original.items.reduce((sum, item) => sum + item.quantity, 0)}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: 'buyer',
        accessorFn: (order) => order.customerName,
        header: 'Buyer',
        cell: ({ row }) => (
          <div className="min-w-[125px]">
            <p className="font-medium">{row.original.customerName}</p>
            <p className="text-muted-foreground flex items-center gap-1 text-xs">
              <MapPin className="size-3.5" />
              {row.original.shippingAddress.city}
            </p>
          </div>
        ),
      },
      {
        id: 'amount',
        accessorFn: (o) => o.total.amount,
        header: 'Amount',
        cell: ({ row }) => formatMoney(row.original.total),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'date',
        accessorFn: (o) => o.createdAt,
        header: 'Date',
        cell: ({ row }) => {
          const [date, time] = formatDateTime(row.original.createdAt).split(', ');
          return (
            <span className="whitespace-nowrap text-xs">
              <span className="block">{date}</span>
              <span className="text-muted-foreground">{time}</span>
            </span>
          );
        },
      },
      {
        id: 'actions',
        header: 'Action',
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                aria-label={`View actions for order ${row.original.number}`}
              >
                View <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/orders/${row.original.id}`}>View order</Link>
              </DropdownMenuItem>
              {!useBackend ? (
                <DropdownMenuItem asChild>
                  <Link href={`/orders/packing-slips?ids=${row.original.id}`}>
                    <Printer /> Print packing slip
                  </Link>
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [url.page, useBackend],
  );

  if (orders.isError)
    return (
      <ErrorState description={getErrorMessage(orders.error)} onRetry={() => orders.refetch()} />
    );

  return (
    <>
      <PageHeader title="Orders" description="Manage your orders and keep track of your sales." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Total Orders',
            value: totalSummary.data?.meta.total ?? orders.data?.meta.total ?? orderRows.length,
            icon: ShoppingCart,
            tone: 'text-primary',
          },
          {
            label: 'Pending',
            value: pendingSummary.data?.meta.total ?? 0,
            icon: Clock3,
            tone: 'text-amber-600',
          },
          {
            label: 'Delivered',
            value:
              (deliveredSummary.data?.meta.total ?? 0) + (completedSummary.data?.meta.total ?? 0),
            icon: CheckCircle2,
            tone: 'text-emerald-600',
          },
          {
            label: 'Cancelled',
            value: cancelledSummary.data?.meta.total ?? 0,
            icon: XCircle,
            tone: 'text-rose-600',
          },
        ].map(({ label, value, icon: Icon, tone }) => (
          <Card key={label}>
            <CardContent className="flex min-h-[92px] items-center gap-3 p-4">
              <Icon className={`${tone} size-8 shrink-0`} strokeWidth={1.8} aria-hidden="true" />
              <span className="bg-border h-10 w-px shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-2xl font-semibold leading-none">{value}</p>
                <p className="text-muted-foreground mt-1 truncate text-sm">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <DataTable
        columns={columns}
        data={visibleOrders}
        isLoading={orders.isPending}
        searchable={false}
        enableSelection={false}
        getRowId={(o) => o.id}
        onRowClick={undefined}
        emptyTitle="No orders found"
        emptyDescription="Orders from customers appear here."
        serverPagination={{
          page: orders.data?.meta.page ?? url.page,
          pageSize: 10,
          total: orders.data?.meta.total ?? 0,
          onPageChange: (page) => url.set({ page }),
        }}
        toolbar={
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search orders by ID, buyer or product..."
                aria-label="Search orders"
                className="pl-9"
              />
            </div>
            <Select
              value={status ?? 'all'}
              onValueChange={(val) => url.set({ status: val === 'all' ? null : val })}
            >
              <SelectTrigger aria-label="Filter by status" className="w-[170px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger aria-label="Filter by date range" className="w-[155px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
                <SelectItem value="all">All time</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant={actionableOnly ? 'default' : 'outline'}
              onClick={() => setActionableOnly((value) => !value)}
              aria-pressed={actionableOnly}
            >
              <Filter /> Filter
            </Button>
          </div>
        }
        bulkActions={(rows, clear) => (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              loading={bulk.isPending}
              onClick={() =>
                bulk.mutate(
                  { ids: rows.map((r) => r.id), action: 'process' },
                  {
                    onSuccess: (r) => {
                      toast.success(
                        `${r.updated} order${r.updated === 1 ? '' : 's'} moved to processing`,
                        r.failed.length
                          ? { description: `Skipped: ${r.failed.join(', ')} (not ready)` }
                          : undefined,
                      );
                      clear();
                    },
                    onError: (e) => toast.error(getErrorMessage(e)),
                  },
                )
              }
            >
              Start processing
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link href={`/orders/packing-slips?ids=${rows.map((r) => r.id).join(',')}`}>
                <Printer /> Print packing slips
              </Link>
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => setCancelIds({ ids: rows.map((r) => r.id), done: clear })}
            >
              <XCircle /> Cancel
            </Button>
          </div>
        )}
      />
      <ConfirmDialog
        open={Boolean(cancelIds)}
        onOpenChange={(o) => !o && setCancelIds(undefined)}
        destructive
        title={`Cancel ${cancelIds?.ids.length ?? 0} order${cancelIds?.ids.length === 1 ? '' : 's'}?`}
        description="Customers will be notified. Orders that already shipped cannot be cancelled and will be skipped."
        confirmLabel="Cancel orders"
        onConfirm={async () => {
          if (!cancelIds) return;
          try {
            const r = await bulk.mutateAsync({ ids: cancelIds.ids, action: 'cancel' });
            toast.success(
              `${r.updated} cancelled`,
              r.failed.length ? { description: `Skipped: ${r.failed.join(', ')}` } : undefined,
            );
            cancelIds.done();
          } catch (e) {
            toast.error(getErrorMessage(e));
          }
        }}
      />
    </>
  );
}
