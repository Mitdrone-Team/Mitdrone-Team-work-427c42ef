'use client';

import { useAuth } from '@mitdrone/auth';
import {
  getErrorMessage,
  useBackendAdjustStock,
  useBackendArchiveOffer,
  useBackendCatalogProducts,
  useBackendConfigureRentalTerms,
  useBackendCreateOffer,
  useBackendInitializeStock,
  useBackendOfferImages,
  useBackendRemoveFile,
  useBackendRentalTerms,
  useBackendStock,
  useBackendSubmitOffer,
  useBackendUpdateOffer,
  useBackendVendorOffers,
  useBulkProducts,
  useDeleteProduct,
  useVendorProducts,
  useCategories,
} from '@mitdrone/sdk';
import {
  Button,
  Card,
  CardContent,
  ConfirmDialog,
  DataTable,
  DataTableColumnHeader,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ErrorState,
  Input,
  Label,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  StatusBadge,
  toast,
  useDebouncedValue,
} from '@mitdrone/ui';
import { formatDateTime, formatMoney } from '@mitdrone/utils';
import {
  Archive,
  ArchiveRestore,
  Box,
  CheckCircle2,
  ChevronDown,
  CirclePause,
  Download,
  Filter,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import { ListingCommission } from './listing-commission';
import { ProductImageUpload, type UploadedImage } from './product-form';

import type { Product, ProductStatus } from '@mitdrone/types';
import type { ColumnDef } from '@tanstack/react-table';

import { useUrlState } from '@/lib/url';

const STATUSES: [string, string][] = [
  ['', 'All statuses'],
  ['active', 'Active'],
  ['pending_review', 'Pending review'],
  ['flagged', 'Flagged'],
  ['archived', 'Archived'],
  ['draft', 'Draft'],
];

type BackendOfferRow = Product & {
  version: number;
  /** Catalog product this offer attaches to (required by the backend offer DTOs). */
  productId: string;
  mode: 'SALE' | 'RENTAL';
  rateUnit: string;
};

function offerStatusToProductStatus(status: unknown): ProductStatus {
  switch (String(status ?? '').toUpperCase()) {
    case 'DRAFT':
      return 'draft';
    case 'SUBMITTED':
      return 'pending_review';
    case 'REJECTED':
      return 'flagged';
    case 'PUBLISHED':
      return 'active';
    case 'ARCHIVED':
      return 'archived';
    default:
      return 'draft';
  }
}

/** Normalize an undocumented backend offer row into the vendor `Product` shape. */
function normalizeBackendOfferRow(raw: unknown): BackendOfferRow {
  const o = (raw ?? {}) as Record<string, unknown>;
  const productSrc = o.product && typeof o.product === 'object' ? o.product : o;
  const prod = productSrc as Record<string, unknown>;
  const nestedProduct =
    o.product && typeof o.product === 'object' ? (o.product as Record<string, unknown>) : undefined;
  const imagesRaw = Array.isArray(prod.images) ? prod.images : [];
  const images = imagesRaw.map((img) => {
    const r = (img ?? {}) as Record<string, unknown>;
    return { url: String(r.url ?? ''), alt: String(r.alt ?? '') };
  });
  const rawAmount = o.amountMinor ?? prod.amountMinor;
  let amount = Number(prod.price ?? 0);
  if (
    typeof rawAmount === 'string' &&
    rawAmount.trim() !== '' &&
    !Number.isNaN(Number(rawAmount))
  ) {
    amount = Number(rawAmount) / 100;
  } else if (typeof rawAmount === 'number') {
    amount = rawAmount / 100;
  }
  const mode = String(o.mode ?? prod.mode ?? 'SALE').toUpperCase();
  const category =
    prod.category && typeof prod.category === 'object'
      ? (prod.category as { id?: unknown })
      : undefined;
  const categoryIds = Array.isArray(prod.categoryIds)
    ? prod.categoryIds.map(String)
    : typeof prod.categoryId === 'string'
      ? [prod.categoryId]
      : typeof category?.id === 'string'
        ? [category.id]
        : [];
  const now = new Date().toISOString();
  return {
    id: String(o.id ?? prod.id ?? ''),
    slug: String(o.slug ?? prod.slug ?? o.id ?? ''),
    title: String(prod.title ?? prod.name ?? o.title ?? 'Untitled offer'),
    description: String(prod.description ?? ''),
    shortDescription: String(prod.shortDescription ?? ''),
    kind: 'drone',
    listingType: mode === 'RENTAL' ? 'rent' : 'sale',
    condition: 'new',
    status: offerStatusToProductStatus(o.status),
    vendorId: String(o.vendorId ?? prod.vendorId ?? ''),
    brand: String(prod.brand ?? ''),
    categoryIds,
    images,
    price: {
      amount,
      currency: String(o.currency ?? prod.currency ?? 'NGN') as 'NGN' | 'USD' | 'GBP' | 'EUR',
    },
    compareAtPrice: undefined,
    rental: undefined,
    variants: [],
    inventory: {
      sku: String(prod.sku ?? ''),
      quantity: Number(prod.quantity ?? 0),
      lowStockThreshold: 5,
      trackInventory: true,
      allowBackorder: false,
    },
    specs: {},
    tags: [],
    rating: 0,
    reviewCount: 0,
    salesCount: 0,
    featured: false,
    createdAt: String(o.createdAt ?? now),
    updatedAt: String(o.updatedAt ?? now),
    version: Number(o.version ?? 1),
    productId: String(o.productId ?? nestedProduct?.id ?? ''),
    mode: mode === 'RENTAL' ? 'RENTAL' : 'SALE',
    rateUnit: String(o.rateUnit ?? prod.rateUnit ?? (mode === 'RENTAL' ? 'day' : 'each')),
  };
}

/** Per-offer backend actions (submit for review / archive) using the offer's version. */
function BackendOfferActions({ orgId, offer }: { orgId: string; offer: BackendOfferRow }) {
  const submit = useBackendSubmitOffer(orgId, offer.id);
  const archive = useBackendArchiveOffer(orgId, offer.id);
  const [pending, setPending] = useState<'submit' | 'archive'>();
  const busy = submit.isPending || archive.isPending;

  const stock = useBackendStock(orgId, offer.id);
  const initStock = useBackendInitializeStock(orgId, offer.id);
  const adjustStock = useBackendAdjustStock(orgId, offer.id);
  const terms = useBackendRentalTerms(orgId, offer.id);
  const saveTerms = useBackendConfigureRentalTerms(orgId, offer.id);

  const [dialog, setDialog] = useState<'stock' | 'terms' | 'images' | 'offer'>();
  const stockVersion = Number((stock.data as { version?: number } | undefined)?.version ?? 1);
  const hasStock = Boolean(stock.data);
  const termsVersion = Number((terms.data as { version?: number } | undefined)?.version ?? 1);

  const [onHand, setOnHand] = useState('0');
  const [delta, setDelta] = useState('0');
  const [adjustReason, setAdjustReason] = useState('');
  const [prep, setPrep] = useState('0');
  const [buffer, setBuffer] = useState('0');
  const [minDur, setMinDur] = useState('60');
  const [maxDur, setMaxDur] = useState('10080');

  const run = async (kind: 'submit' | 'archive') => {
    setPending(kind);
    try {
      if (kind === 'submit') await submit.mutateAsync({ expectedVersion: offer.version });
      else await archive.mutateAsync({ expectedVersion: offer.version });
      toast.success(kind === 'submit' ? 'Submitted for review' : 'Offer archived');
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setPending(undefined);
    }
  };

  const runStock = async () => {
    try {
      if (!hasStock) {
        await initStock.mutateAsync({ kind: 'QUANTITY', initialOnHand: Number(onHand) || 0 });
      } else {
        await adjustStock.mutateAsync({
          expectedVersion: stockVersion,
          delta: Number(delta) || 0,
          reason: adjustReason,
        });
      }
      toast.success('Stock updated');
      setDialog(undefined);
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  const runTerms = async () => {
    try {
      await saveTerms.mutateAsync({
        preparationMinutes: Number(prep) || 0,
        returnBufferMinutes: Number(buffer) || 0,
        minimumDurationMinutes: Number(minDur) || 1,
        maximumDurationMinutes: Number(maxDur) || 1,
        expectedVersion: termsVersion,
      });
      toast.success('Rental terms saved');
      setDialog(undefined);
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" aria-label={`View actions for ${offer.title}`}>
            View <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link href={`/products/${offer.id}/edit`}>
              <Pencil /> Edit
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog('stock')}>Manage stock</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog('terms')}>Rental terms</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog('images')}>Manage photos</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog('offer')}>
            Price &amp; listing mode
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {offer.status === 'draft' || offer.status === 'flagged' ? (
            <DropdownMenuItem disabled={busy} onSelect={() => void run('submit')}>
              <ArchiveRestore /> Submit for review
            </DropdownMenuItem>
          ) : null}
          {offer.status !== 'archived' ? (
            <DropdownMenuItem disabled={busy} onSelect={() => void run('archive')}>
              <Archive /> Archive
            </DropdownMenuItem>
          ) : null}
          {pending ? (
            <DropdownMenuItem disabled>
              {pending === 'submit' ? 'Submitting…' : 'Archiving…'}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={dialog === 'stock'} onOpenChange={(o) => !o && setDialog(undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage stock — {offer.title}</DialogTitle>
            <DialogDescription>
              {hasStock
                ? 'Adjust the on-hand quantity with a reason.'
                : 'Create the stock record for this offer.'}
            </DialogDescription>
          </DialogHeader>
          {stock.isPending ? (
            <Skeleton className="h-20 w-full" />
          ) : hasStock ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="stock-delta">Adjustment (+/-)</Label>
                <Input
                  id="stock-delta"
                  inputMode="numeric"
                  value={delta}
                  onChange={(e) => setDelta(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="stock-reason">Reason</Label>
                <Input
                  id="stock-reason"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="stock-onhand">Initial on-hand</Label>
              <Input
                id="stock-onhand"
                inputMode="numeric"
                value={onHand}
                onChange={(e) => setOnHand(e.target.value.replace(/\D/g, ''))}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(undefined)}>
              Cancel
            </Button>
            <Button
              loading={initStock.isPending || adjustStock.isPending}
              onClick={() => void runStock()}
            >
              {hasStock ? 'Adjust' : 'Create stock'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === 'terms'} onOpenChange={(o) => !o && setDialog(undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rental terms — {offer.title}</DialogTitle>
            <DialogDescription>Timing rules applied to rentals of this offer.</DialogDescription>
          </DialogHeader>
          {terms.isPending ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="t-prep">Preparation (min)</Label>
                <Input
                  id="t-prep"
                  inputMode="numeric"
                  value={prep}
                  onChange={(e) => setPrep(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-buffer">Return buffer (min)</Label>
                <Input
                  id="t-buffer"
                  inputMode="numeric"
                  value={buffer}
                  onChange={(e) => setBuffer(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-min">Min duration (min)</Label>
                <Input
                  id="t-min"
                  inputMode="numeric"
                  value={minDur}
                  onChange={(e) => setMinDur(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t-max">Max duration (min)</Label>
                <Input
                  id="t-max"
                  inputMode="numeric"
                  value={maxDur}
                  onChange={(e) => setMaxDur(e.target.value)}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(undefined)}>
              Cancel
            </Button>
            <Button loading={saveTerms.isPending} onClick={() => void runTerms()}>
              Save terms
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === 'images'} onOpenChange={(o) => !o && setDialog(undefined)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Listing photos — {offer.title}</DialogTitle>
            <DialogDescription>Photos shown on the storefront for this listing.</DialogDescription>
          </DialogHeader>
          <OfferPhotos offerId={offer.id} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(undefined)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {dialog === 'offer' ? (
        <OfferFormDialog orgId={orgId} offer={offer} onClose={() => setDialog(undefined)} />
      ) : null}
    </>
  );
}

/** Defensively extracts published images from a catalog-images response (live shape is undocumented). */
function extractOfferImages(response: unknown): { id?: string; url: string }[] {
  const record = (response ?? {}) as Record<string, unknown>;
  const list: unknown[] = Array.isArray(response)
    ? response
    : Array.isArray(record.images)
      ? (record.images as unknown[])
      : Array.isArray(record.data)
        ? (record.data as unknown[])
        : Array.isArray(record.files)
          ? (record.files as unknown[])
          : [];
  const out: { id?: string; url: string }[] = [];
  for (const item of list) {
    if (typeof item === 'string' && item.length > 0) {
      out.push({ url: item });
    } else if (typeof item === 'object' && item !== null) {
      const r = item as Record<string, unknown>;
      const url =
        typeof r.url === 'string' ? r.url : typeof r.publicUrl === 'string' ? r.publicUrl : '';
      if (url.length > 0) {
        out.push({
          id: typeof r.id === 'string' ? r.id : typeof r.fileId === 'string' ? r.fileId : undefined,
          url,
        });
      }
    }
  }
  return out;
}

/** Published offer photos (catalog images endpoint) + OFFER_IMAGE uploads to R2. */
function OfferPhotos({ offerId }: { offerId: string }) {
  const images = useBackendOfferImages(offerId);
  const removeFile = useBackendRemoveFile();
  const [uploaded, setUploaded] = useState<UploadedImage[]>([]);
  const published = extractOfferImages(images.data);

  const handleChange = (next: UploadedImage[]) => {
    setUploaded(next);
    void images.refetch();
  };

  const removePublished = async (id: string) => {
    try {
      await removeFile.mutateAsync(id);
      toast.success('Photo removed');
      void images.refetch();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  return (
    <div className="space-y-4">
      {images.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : published.length > 0 ? (
        <div className="grid grid-cols-3 gap-2">
          {published.map((img, i) => (
            <div
              key={`${img.url}-${i}`}
              className="relative aspect-square overflow-hidden rounded-lg border"
            >
              <Image
                src={img.url}
                alt={`Offer photo ${i + 1}`}
                fill
                sizes="(max-width: 640px) 33vw, 160px"
                className="h-full w-full object-cover"
              />
              {img.id ? (
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute right-1 top-1"
                  aria-label={`Remove photo ${i + 1}`}
                  onClick={() => void removePublished(img.id ?? '')}
                >
                  ×
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">
          No published photos yet. Uploaded photos appear here once saved.
        </p>
      )}
      <ProductImageUpload
        value={uploaded}
        onChange={handleChange}
        resourceId={offerId}
        purpose="OFFER_IMAGE"
      />
    </div>
  );
}

/** Defensively extracts catalog products from an undocumented catalog-products response. */
function extractCatalogProducts(
  response: unknown,
): { id: string; name: string; categoryName?: string }[] {
  const record = (response ?? {}) as Record<string, unknown>;
  const list: unknown[] = Array.isArray(response)
    ? response
    : Array.isArray(record.products)
      ? (record.products as unknown[])
      : Array.isArray(record.data)
        ? (record.data as unknown[])
        : Array.isArray(record.items)
          ? (record.items as unknown[])
          : [];
  const out: { id: string; name: string; categoryName?: string }[] = [];
  for (const item of list) {
    if (typeof item !== 'object' || item === null) continue;
    const r = item as Record<string, unknown>;
    const id = typeof r.id === 'string' ? r.id : typeof r.productId === 'string' ? r.productId : '';
    if (!id) continue;
    const name =
      typeof r.name === 'string' && r.name
        ? r.name
        : typeof r.title === 'string' && r.title
          ? r.title
          : id;
    const category = r.category as { name?: unknown } | undefined;
    const categoryName = typeof category?.name === 'string' ? category.name : undefined;
    out.push({ id, name, categoryName });
  }
  return out;
}

/**
 * Create/update a backend offer. Backend offers attach to an existing staff
 * catalog product, so creation starts from the catalog-products picker;
 * editing pre-fills the current product/mode/price and sends `expectedVersion`.
 */
function OfferFormDialog({
  orgId,
  offer,
  onClose,
}: {
  orgId: string;
  offer?: BackendOfferRow;
  onClose: () => void;
}) {
  const catalog = useBackendCatalogProducts({ page: 1, limit: 100 });
  const createOffer = useBackendCreateOffer(orgId);
  const updateOffer = useBackendUpdateOffer(orgId, offer?.id ?? '');
  const isEdit = Boolean(offer);

  const [productId, setProductId] = useState(offer?.productId || '');
  const [mode, setMode] = useState<'SALE' | 'RENTAL'>(
    offer?.mode ?? (offer?.listingType === 'rent' ? 'RENTAL' : 'SALE'),
  );
  const [amount, setAmount] = useState(offer ? String(offer.price.amount) : '');
  const [currency, setCurrency] = useState<string>(offer?.price.currency ?? 'NGN');
  const [rentalUnit, setRentalUnit] = useState<'HOUR' | 'DAY' | 'WEEK'>(
    offer?.rateUnit === 'HOUR' || offer?.rateUnit === 'WEEK' ? offer.rateUnit : 'DAY',
  );
  const rateUnit = mode === 'SALE' ? 'ITEM' : rentalUnit;

  const catalogProducts = extractCatalogProducts(catalog.data);
  const productOptions =
    offer?.productId && !catalogProducts.some((p) => p.id === offer.productId)
      ? [{ id: offer.productId, name: offer.title, categoryName: undefined }, ...catalogProducts]
      : catalogProducts;

  const busy = createOffer.isPending || updateOffer.isPending;

  const save = async () => {
    if (!productId) {
      toast.error('Select a catalog product');
      return;
    }
    const trimmed = amount.trim();
    const amountMinor = trimmed === '' ? null : String(Math.round(Number(trimmed) * 100));
    if (amountMinor !== null && !/^\d+$/.test(amountMinor)) {
      toast.error('Enter a valid amount');
      return;
    }
    const code = currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) {
      toast.error('Currency must be a 3-letter code');
      return;
    }
    try {
      if (offer) {
        await updateOffer.mutateAsync({
          productId,
          mode,
          amountMinor,
          currency: code,
          rateUnit,
          expectedVersion: offer.version,
        });
        toast.success('Offer updated');
      } else {
        await createOffer.mutateAsync({
          productId,
          mode,
          amountMinor,
          currency: code,
          rateUnit,
        });
        toast.success('Offer created');
      }
      onClose();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit offer — ${offer?.title}` : 'Create offer'}</DialogTitle>
          <DialogDescription>
            Offers attach to an existing catalog product. The amount is entered in major units and
            saved in minor units.
          </DialogDescription>
        </DialogHeader>
        {isEdit ? null : <ListingCommission organizationId={orgId} />}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="offer-product">Catalog product</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger id="offer-product" aria-label="Catalog product">
                <SelectValue placeholder="Select a product" />
              </SelectTrigger>
              <SelectContent>
                {catalog.isPending ? (
                  <SelectItem value="__loading" disabled>
                    Loading catalog…
                  </SelectItem>
                ) : productOptions.length > 0 ? (
                  productOptions.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.categoryName ? `${p.name} (${p.categoryName})` : p.name}
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="__none" disabled>
                    No catalog products available
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            {catalog.isError ? (
              <p className="text-destructive text-xs">
                Could not load the catalog. {getErrorMessage(catalog.error)}
              </p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="offer-mode">Listing mode</Label>
            <Select value={mode} onValueChange={(val) => setMode(val as 'SALE' | 'RENTAL')}>
              <SelectTrigger id="offer-mode" aria-label="Listing mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SALE">Sale</SelectItem>
                <SelectItem value="RENTAL">Rental</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="offer-amount">Amount</Label>
              <Input
                id="offer-amount"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="offer-currency">Currency</Label>
              <Input
                id="offer-currency"
                maxLength={3}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="offer-rate-unit">Rate unit</Label>
            {mode === 'SALE' ? (
              <Input id="offer-rate-unit" value="Per item" readOnly />
            ) : (
              <Select
                value={rentalUnit}
                onValueChange={(unit) => setRentalUnit(unit as typeof rentalUnit)}
              >
                <SelectTrigger id="offer-rate-unit" aria-label="Rate unit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HOUR">Per hour</SelectItem>
                  <SelectItem value="DAY">Per day</SelectItem>
                  <SelectItem value="WEEK">Per week</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={() => void save()}>
            {isEdit ? 'Save changes' : 'Create offer'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Header action (backend mode only) that opens the offer creation dialog. */
function CreateOfferButton({ orgId }: { orgId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Plus /> New offer
      </Button>
      {open ? <OfferFormDialog orgId={orgId} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

type Confirm = {
  kind: 'delete' | 'archive' | 'activate';
  ids: string[];
  label: string;
  done?: () => void;
};

export function ProductTable({
  backendData,
  vendorId: propVendorId,
  useBackend = false,
}: {
  backendData?: Product[];
  vendorId?: string;
  /** When true, fetch offers from backend endpoints instead of mock seller API. */
  useBackend?: boolean;
}) {
  const { user } = useAuth();
  const v = propVendorId ?? user?.vendorId;
  const url = useUrlState();
  const [search, setSearch] = useState(url.get('q') ?? '');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const debounced = useDebouncedValue(search, 350);
  const status = url.get('status');
  useEffect(() => {
    if ((url.get('q') ?? '') !== debounced) url.set({ q: debounced || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to the debounced text
  }, [debounced]);

  const backend = useBackendVendorOffers(v ?? '', { page: url.page, limit: 10 });
  const mock = useVendorProducts(v, {
    page: url.page,
    pageSize: 10,
    ...(status ? { status: status as ProductStatus } : {}),
    ...(url.get('q') ? { q: url.get('q') as string } : {}),
  });
  const allSummary = useVendorProducts(v, { page: 1, pageSize: 1 });
  const activeSummary = useVendorProducts(v, { page: 1, pageSize: 1, status: 'active' });
  const draftSummary = useVendorProducts(v, { page: 1, pageSize: 1, status: 'draft' });
  const archivedSummary = useVendorProducts(v, { page: 1, pageSize: 1, status: 'archived' });
  const pendingSummary = useVendorProducts(v, { page: 1, pageSize: 1, status: 'pending_review' });
  const products = backendData
    ? {
        data: backendData,
        meta: { page: url.page, pageSize: 10, total: backendData.length, totalPages: 1 },
        isPending: false,
        isError: false,
        error: null,
        refetch: () => {},
      }
    : useBackend && v
      ? (() => {
          const raw = backend.data as unknown as
            { data?: unknown[]; offers?: unknown[] } | unknown[] | undefined;
          const rowsRaw = Array.isArray(raw) ? raw : (raw?.data ?? raw?.offers ?? []);
          const rows = rowsRaw.map(normalizeBackendOfferRow);
          return {
            data: rows,
            meta: { page: url.page, pageSize: 10, total: rows.length, totalPages: 1 },
            isPending: backend.isPending,
            isError: backend.isError,
            error: backend.error as Error | null,
            refetch: backend.refetch,
          };
        })()
      : mock;
  const categories = useCategories();
  const categoryId = url.get('category');
  const productList = Array.isArray(products.data) ? products.data : (products.data?.data ?? []);
  const filteredProductList = productList.filter((product) => {
    const categoryName =
      categories.data?.find((c) => product.categoryIds.includes(c.id))?.name ?? '';
    const query = url.get('q')?.toLowerCase();
    return (
      (!categoryId || product.categoryIds.includes(categoryId)) &&
      (!useBackend || !status || product.status === status) &&
      (!useBackend ||
        !query ||
        `${product.title} ${product.inventory.sku} ${categoryName}`.toLowerCase().includes(query))
    );
  });
  const visibleProductList = lowStockOnly
    ? filteredProductList.filter((p) => p.inventory.quantity <= p.inventory.lowStockThreshold)
    : filteredProductList;
  const bulk = useBulkProducts(v ?? '');
  const del = useDeleteProduct(v ?? '');
  const [confirm, setConfirm] = useState<Confirm>();

  async function runConfirm() {
    if (!confirm) return;
    try {
      if (confirm.kind === 'delete' && confirm.ids.length === 1)
        await del.mutateAsync(confirm.ids[0] ?? '');
      else await bulk.mutateAsync({ ids: confirm.ids, action: confirm.kind });
      toast.success(
        confirm.kind === 'delete'
          ? 'Deleted'
          : confirm.kind === 'archive'
            ? 'Archived'
            : 'Restored for review',
      );
      confirm.done?.();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  }

  const columns = useMemo<ColumnDef<Product>[]>(
    () => [
      {
        id: 'rowNumber',
        header: '#',
        enableSorting: false,
        cell: ({ row }) => (url.page - 1) * 10 + row.index + 1,
      },
      {
        id: 'product',
        accessorFn: (p) => p.title,
        header: ({ column }) => <DataTableColumnHeader column={column} title="Product" />,
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex min-w-[220px] items-center gap-3">
              <span className="bg-muted relative size-12 shrink-0 overflow-hidden rounded-md">
                {p.images[0] ? (
                  <Image src={p.images[0].url} alt="" fill sizes="48px" className="object-cover" />
                ) : null}
              </span>
              <div className="min-w-0">
                <Link
                  href={`/products/${p.id}/edit`}
                  className="line-clamp-1 font-medium hover:underline"
                >
                  {p.title}
                </Link>
                <p className="text-muted-foreground line-clamp-1 text-xs">{p.shortDescription}</p>
              </div>
            </div>
          );
        },
      },
      {
        id: 'sku',
        accessorFn: (p) => p.inventory.sku,
        header: 'Seller SKU',
        cell: ({ row }) => (
          <span className="whitespace-nowrap">{row.original.inventory.sku || '—'}</span>
        ),
      },
      {
        id: 'category',
        accessorFn: (p) => p.categoryIds[0] ?? '',
        header: 'Category',
        cell: ({ row }) => {
          const category = categories.data?.find((c) => row.original.categoryIds.includes(c.id));
          return (
            <span className="rounded-full border px-3 py-1 text-xs">
              {category?.name ?? 'Uncategorized'}
            </span>
          );
        },
      },
      {
        id: 'price',
        accessorFn: (p) => p.price.amount,
        header: ({ column }) => <DataTableColumnHeader column={column} title="Price" />,
        cell: ({ row }) => formatMoney(row.original.price),
      },
      {
        id: 'subsidyPrice',
        accessorFn: (p) => p.subsidyPrice?.amount ?? 0,
        header: 'Subsidy Price',
        cell: ({ row }) =>
          row.original.subsidyPrice ? (
            formatMoney(row.original.subsidyPrice)
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: 'stock',
        accessorFn: (p) => p.inventory.quantity,
        header: 'Stock',
        cell: ({ row }) => {
          const p = row.original;
          const low = p.inventory.quantity <= p.inventory.lowStockThreshold;
          return (
            <span className={low ? 'text-warning font-semibold' : ''}>{p.inventory.quantity}</span>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'rating',
        accessorFn: (p) => p.rating,
        header: 'Rating',
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Star className="size-4 fill-amber-400 text-amber-500" aria-hidden="true" />
            {row.original.rating ? row.original.rating.toFixed(1) : '—'}
          </span>
        ),
      },
      {
        id: 'updated',
        accessorFn: (p) => p.updatedAt,
        header: 'Updated',
        cell: ({ row }) => {
          const [date, time] = formatDateTime(row.original.updatedAt).split(', ');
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
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const p = row.original;
          if (useBackend && v) {
            return <BackendOfferActions orgId={v} offer={p as BackendOfferRow} />;
          }
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" aria-label={`View actions for ${p.title}`}>
                  View <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href={`/products/${p.id}/edit`}>
                    <Pencil /> Edit
                  </Link>
                </DropdownMenuItem>
                {p.status === 'archived' ? (
                  <DropdownMenuItem
                    onSelect={() => setConfirm({ kind: 'activate', ids: [p.id], label: p.title })}
                  >
                    <ArchiveRestore /> Restore
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onSelect={() => setConfirm({ kind: 'archive', ids: [p.id], label: p.title })}
                  >
                    <Archive /> Archive
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  destructive
                  onSelect={() => setConfirm({ kind: 'delete', ids: [p.id], label: p.title })}
                >
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [categories.data, url.page, useBackend, v],
  );

  let productMeta: { page: number; pageSize: number; total: number; totalPages: number };
  let productPending: boolean;
  let productError: boolean;

  if (Array.isArray(products)) {
    productMeta = { page: url.page, pageSize: 10, total: products.length, totalPages: 1 };
    productPending = false;
    productError = false;
  } else {
    const data = products.data;
    if (Array.isArray(data)) {
      productMeta = { page: url.page, pageSize: 10, total: data.length, totalPages: 1 };
    } else {
      productMeta = data?.meta ?? { page: 1, pageSize: 10, total: 0, totalPages: 1 };
    }
    productPending = products.isPending;
    productError = products.isError;
  }

  if (productError)
    return (
      <ErrorState
        description={getErrorMessage((products as { error: Error }).error)}
        onRetry={() => (products as { refetch: () => void }).refetch()}
      />
    );

  const summaryCards: { label: string; value: number; icon: LucideIcon; tone: string }[] = [
    {
      label: 'Total Products',
      value: allSummary.data?.meta.total ?? productMeta.total,
      icon: Box,
      tone: 'text-primary',
    },
    {
      label: 'Active',
      value: activeSummary.data?.meta.total ?? 0,
      icon: CheckCircle2,
      tone: 'text-emerald-600',
    },
    {
      label: 'Inactive',
      value: (draftSummary.data?.meta.total ?? 0) + (archivedSummary.data?.meta.total ?? 0),
      icon: CirclePause,
      tone: 'text-muted-foreground',
    },
    {
      label: 'Pending Review',
      value: pendingSummary.data?.meta.total ?? 0,
      icon: TriangleAlert,
      tone: 'text-amber-600',
    },
  ];

  return (
    <>
      <PageHeader
        title="Products"
        description="Manage your products and keep your catalogue up to date."
      />
      <div className="flex flex-col gap-3 xl:flex-row xl:items-stretch">
        <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map(({ label, value, icon: Icon, tone }) => (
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
        <div className="flex flex-wrap items-center gap-2 xl:shrink-0">
          {useBackend && v ? <CreateOfferButton orgId={v} /> : null}
          <Button asChild>
            <Link href="/products/new">
              <Plus /> Add Product
            </Link>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Download /> Export/Import <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() => {
                  const csv = [
                    'Product,SKU,Category,Price,Stock,Status,Rating,Updated',
                    ...productList.map((p) => {
                      const category =
                        categories.data?.find((c) => p.categoryIds.includes(c.id))?.name ?? '';
                      return [
                        p.title,
                        p.inventory.sku,
                        category,
                        p.price.amount,
                        p.inventory.quantity,
                        p.status,
                        p.rating,
                        p.updatedAt,
                      ]
                        .map((value) => `"${String(value).replaceAll('"', '""')}"`)
                        .join(',');
                    }),
                  ].join('\n');
                  const objectUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
                  const anchor = document.createElement('a');
                  anchor.href = objectUrl;
                  anchor.download = 'mitdrone-products.csv';
                  anchor.click();
                  URL.revokeObjectURL(objectUrl);
                }}
              >
                Export current page as CSV
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/products/bulk-upload">Import products from CSV</Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <DataTable
        columns={columns}
        data={visibleProductList}
        isLoading={productPending}
        searchable={false}
        enableSelection={false}
        getRowId={(p) => p.id}
        emptyTitle="No products found"
        emptyDescription={
          status || url.get('q')
            ? 'Try changing the search or status filter.'
            : 'Add your first product to start selling.'
        }
        serverPagination={{
          page: productMeta.page,
          pageSize: 10,
          total: productMeta.total,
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
                placeholder="Search products by name, SKU or category..."
                aria-label="Search products"
                className="pl-9"
              />
            </div>
            <Select
              value={categoryId ?? 'all'}
              onValueChange={(val) => url.set({ category: val === 'all' ? null : val })}
            >
              <SelectTrigger aria-label="Filter by category" className="w-[180px]">
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {(categories.data ?? []).map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={status ?? 'all'}
              onValueChange={(val) => url.set({ status: val === 'all' ? null : val })}
            >
              <SelectTrigger aria-label="Filter by status" className="w-[170px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map(([value, label]) => (
                  <SelectItem key={value || 'all'} value={value || 'all'}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant={lowStockOnly ? 'default' : 'outline'}
              onClick={() => setLowStockOnly((value) => !value)}
              aria-pressed={lowStockOnly}
            >
              <Filter />
              Filter
            </Button>
          </div>
        }
        bulkActions={(rows, clear) => (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setConfirm({
                  kind: 'archive',
                  ids: rows.map((r) => r.id),
                  label: `${rows.length} products`,
                  done: clear,
                })
              }
            >
              <Archive /> Archive
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setConfirm({
                  kind: 'activate',
                  ids: rows.map((r) => r.id),
                  label: `${rows.length} products`,
                  done: clear,
                })
              }
            >
              <ArchiveRestore /> Restore
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() =>
                setConfirm({
                  kind: 'delete',
                  ids: rows.map((r) => r.id),
                  label: `${rows.length} products`,
                  done: clear,
                })
              }
            >
              <Trash2 /> Delete
            </Button>
          </div>
        )}
      />
      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => !open && setConfirm(undefined)}
        destructive={confirm?.kind === 'delete'}
        title={
          confirm?.kind === 'delete'
            ? `Delete ${confirm.label}?`
            : confirm?.kind === 'archive'
              ? `Archive ${confirm?.label}?`
              : `Restore ${confirm?.label}?`
        }
        description={
          confirm?.kind === 'delete'
            ? 'This permanently removes the listing and cannot be undone.'
            : confirm?.kind === 'archive'
              ? 'Archived products are hidden from the storefront. You can restore them later.'
              : 'Restored products go back through review before they appear in the store.'
        }
        confirmLabel={
          confirm?.kind === 'delete'
            ? 'Delete'
            : confirm?.kind === 'archive'
              ? 'Archive'
              : 'Restore'
        }
        onConfirm={runConfirm}
      />
    </>
  );
}
