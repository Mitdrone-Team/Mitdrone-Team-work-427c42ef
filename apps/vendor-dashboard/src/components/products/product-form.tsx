'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@mitdrone/auth';
import {
  api,
  applyApiError,
  getErrorMessage,
  isApiError,
  useBackendUploadFile,
  useCreateProduct,
  useUpdateProduct,
  useVendorProduct,
} from '@mitdrone/sdk';
import {
  productFormSchema,
  type Product,
  type ProductFormValues,
  type UploadPurpose,
} from '@mitdrone/types';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  PageHeader,
  RootError,
  SelectField,
  Skeleton,
  StatusBadge,
  TextField,
  TextareaField,
  toast,
} from '@mitdrone/ui';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';

import { CategoryField, NumberField, TagsField } from './form-parts';
import { ListingCommission } from './listing-commission';

import type { z } from 'zod';

import { env } from '@/lib/env';

// TipTap is only downloaded on the pages that edit descriptions.
const RichTextEditor = dynamic(() => import('./rich-text-editor'), {
  ssr: false,
  loading: () => <Skeleton className="h-[260px] w-full" />,
});

type Input = z.input<typeof productFormSchema>;

const KINDS = [
  { value: 'drone', label: 'Drone' },
  { value: 'accessory', label: 'Accessory' },
  { value: 'spare_part', label: 'Spare part' },
  { value: 'payload', label: 'Payload' },
  { value: 'equipment', label: 'Equipment' },
];
const CONDITIONS = [
  { value: 'new', label: 'New' },
  { value: 'used', label: 'Used' },
  { value: 'refurbished', label: 'Refurbished' },
];

export interface UploadedImage {
  id: string;
  url: string;
  publicId: string;
}

/**
 * Uploads via the backend's presigned R2 flow (create upload session → PUT
 * bytes to storage → complete), so no third-party upload credentials live in
 * the browser. `resourceId` must be the existing product id (PRODUCT_IMAGE
 * purpose). In create mode there is no product yet, so uploads are deferred:
 * files queue locally and the editor uploads them right after creation.
 */
export function ProductImageUpload({
  value,
  onChange,
  resourceId,
  purpose = 'PRODUCT_IMAGE',
  deferUpload = false,
  onPendingChange,
}: {
  value: UploadedImage[];
  onChange: (v: UploadedImage[]) => void;
  resourceId: string;
  purpose?: UploadPurpose;
  deferUpload?: boolean;
  onPendingChange?: (files: File[]) => void;
}) {
  const uploadFile = useBackendUploadFile();
  const [pending, setPending] = useState<{ file: File; previewUrl: string }[]>([]);

  const MAX_IMAGES = 5;
  const MAX_SIZE_MB = 5;
  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

  const emitPending = (next: { file: File; previewUrl: string }[]) => {
    setPending(next);
    onPendingChange?.(next.map((item) => item.file));
  };

  const validateFile = (file: File): string | null => {
    if (file.size > MAX_SIZE_MB * 1024 * 1024)
      return `${file.name} exceeds ${MAX_SIZE_MB}MB limit.`;
    if (!ALLOWED_TYPES.includes(file.type)) return `${file.name} must be a JPG, PNG or WebP image.`;
    return null;
  };

  const removePending = (index: number) => {
    const next = pending.filter((_, i) => i !== index);
    const removed = pending[index];
    if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
    emitPending(next);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    if (deferUpload) {
      const next = [...pending];
      for (const file of files) {
        if (value.length + next.length >= MAX_IMAGES) break;
        const error = validateFile(file);
        if (error) {
          toast.error(error);
          continue;
        }
        next.push({
          file,
          previewUrl:
            typeof URL !== 'undefined' && 'createObjectURL' in URL ? URL.createObjectURL(file) : '',
        });
      }
      emitPending(next);
      e.target.value = '';
      return;
    }

    const next = [...value];
    for (const file of files) {
      if (next.length >= MAX_IMAGES) break;
      const error = validateFile(file);
      if (error) {
        toast.error(error);
        continue;
      }

      try {
        const uploaded = await uploadFile.mutateAsync({
          file,
          purpose,
          resourceId,
        });
        next.push({ id: uploaded.id, url: uploaded.url, publicId: uploaded.id });
      } catch (err) {
        toast.error(`Upload failed for ${file.name}: ${getErrorMessage(err)}`);
      }
    }

    onChange(next);
    e.target.value = '';
  };

  const removeImage = (id: string) => {
    onChange(value.filter((img) => img.id !== id));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium leading-none">Product photos</span>
        <p className="text-muted-foreground text-xs">
          {value.length + pending.length}/{MAX_IMAGES} images
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {value.map((img) => (
          <div key={img.id} className="relative aspect-square overflow-hidden rounded-lg border">
            <Image
              unoptimized={img.url.startsWith('http')}
              src={img.url}
              alt={`Product photo ${img.id}`}
              className="h-full w-full object-cover"
              fill
              sizes="(max-width: 640px) 100vw, 50vw"
            />
            <Button
              variant="destructive"
              size="icon"
              className="absolute right-1 top-1"
              onClick={() => removeImage(img.id)}
            >
              ×
            </Button>
          </div>
        ))}
        {pending.map((item, i) => (
          <div
            key={`${item.file.name}-${i}`}
            className="relative aspect-square overflow-hidden rounded-lg border"
          >
            {item.previewUrl ? (
              <Image
                src={item.previewUrl}
                alt={item.file.name}
                className="h-full w-full object-cover"
                fill
                sizes="(max-width: 640px) 100vw, 50vw"
              />
            ) : (
              <div className="text-muted-foreground flex h-full w-full items-center justify-center p-2 text-center text-xs">
                {item.file.name}
              </div>
            )}
            <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">
              After save
            </span>
            <Button
              variant="destructive"
              size="icon"
              className="absolute right-1 top-1"
              onClick={() => removePending(i)}
            >
              ×
            </Button>
          </div>
        ))}
        {value.length + pending.length < MAX_IMAGES && (
          <label className="hover:border-primary flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed transition-colors">
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={handleFileSelect}
            />
            <svg
              className="text-muted-foreground mb-1 h-6 w-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <span className="text-muted-foreground text-xs">Add photos</span>
          </label>
        )}
      </div>
      {pending.length > 0 && (
        <p className="text-muted-foreground text-xs">
          Photos are queued and will upload right after the product is saved.
        </p>
      )}
      {value.length > 0 && (
        <p className="text-muted-foreground text-xs">
          Images are uploaded to secure storage and appear on the storefront after approval.
        </p>
      )}
    </div>
  );
}

function toFormValues(p?: Product): Input {
  return {
    title: p?.title ?? '',
    shortDescription: p?.shortDescription ?? '',
    description: p?.description ?? '',
    kind: p?.kind ?? 'drone',
    listingType: 'sale',
    condition: p?.condition ?? 'new',
    brand: p?.brand ?? '',
    categoryIds: p?.categoryIds ?? [],
    priceMajor: p ? p.price.amount / 100 : undefined,
    compareAtPriceMajor: p?.compareAtPrice ? p.compareAtPrice.amount / 100 : undefined,
    sku: p?.inventory.sku ?? '',
    serialNumber: p?.serialNumber ?? p?.specs?.['Serial number'] ?? '',
    quantity: p?.inventory.quantity ?? 1,
    lowStockThreshold: p?.inventory.lowStockThreshold ?? 2,
    tags: p?.tags ?? [],
    images: p?.images ?? [],
  } as Input;
}

function Editor({ product }: { product?: Product }) {
  const { user } = useAuth();
  const router = useRouter();
  const v = user?.vendorId ?? '';
  const create = useCreateProduct(v);
  const update = useUpdateProduct(v, product?.id ?? '');
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const uploadFile = useBackendUploadFile();
  const form = useForm<Input, unknown, ProductFormValues>({
    resolver: zodResolver(productFormSchema) as unknown as Resolver<
      Input,
      unknown,
      ProductFormValues
    >,
    defaultValues: toFormValues(product),
  });
  const notApproved = form.formState.errors.root?.message?.toLowerCase().includes('approved');

  useEffect(() => {
    if (product?.images?.length) {
      setImages(
        product.images.map((img, idx) => ({
          id: `img_existing_${idx}`,
          url: img.url,
          publicId: `existing_${idx}`,
        })),
      );
    }
  }, [product]);

  const handleImagesChange = (next: UploadedImage[]) => {
    setImages(next);
    form.setValue(
      'images',
      next.map((img, i) => ({
        url: img.url,
        alt: i === 0 ? 'Primary image' : `View ${i + 1}`,
      })),
      { shouldDirty: true },
    );
  };

  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-6"
        onSubmit={form.handleSubmit(async (values) => {
          try {
            if (product) {
              await update.mutateAsync({ ...values, listingType: 'sale' });
            } else {
              const uploadFirst =
                pendingFiles.length > 0 && env.NEXT_PUBLIC_ENABLE_MOCKS === 'false';
              const created = await create.mutateAsync({
                ...values,
                listingType: 'sale',
                ...(uploadFirst && { deferSubmission: true }),
              });
              if (uploadFirst) {
                try {
                  for (const file of pendingFiles) {
                    await uploadFile.mutateAsync({
                      file,
                      purpose: 'OFFER_IMAGE',
                      resourceId: created.id,
                    });
                  }
                  // Each completed photo increments the offer version.
                  const current = (await api.seller.product(v, created.id)) as Product & {
                    version: number;
                  };
                  await api.backend.vendorOffers.submit(v, created.id, {
                    expectedVersion: current.version,
                  });
                } catch (error) {
                  toast.error('Listing saved as a draft', { description: getErrorMessage(error) });
                  router.push('/products');
                  return;
                }
              } else if (pendingFiles.length > 0) {
                const uploadedImages: { url: string; alt: string }[] = [];
                for (const [i, file] of pendingFiles.entries()) {
                  const uploaded = await uploadFile.mutateAsync({
                    file,
                    purpose: 'PRODUCT_IMAGE',
                    resourceId: created.id,
                  });
                  uploadedImages.push({
                    url: uploaded.url,
                    alt: i === 0 ? 'Primary image' : `View ${i + 1}`,
                  });
                }
                await api.seller.updateProduct(v, created.id, { images: uploadedImages });
              }
            }
            toast.success(
              product ? 'Product updated' : 'Product submitted for review',
              product ? undefined : { description: 'It goes live once Mitdrone approves it.' },
            );
            router.push('/products');
          } catch (e) {
            if (isApiError(e) && e.code === 'vendor_not_approved')
              form.setError('root', { message: getErrorMessage(e) });
            else applyApiError(form, e);
          }
        })}
      >
        <PageHeader
          title={product ? 'Edit product' : 'New product'}
          description={
            product ? undefined : 'New listings are reviewed before they appear on the storefront.'
          }
          actions={
            <>
              <Button asChild variant="outline">
                <Link href="/products">Cancel</Link>
              </Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {product ? 'Save changes' : 'Submit for review'}
              </Button>
            </>
          }
        />
        <RootError message={form.formState.errors.root?.message} />
        {product ? null : <ListingCommission organizationId={v} />}
        {notApproved ? (
          <p className="text-sm">
            <Link href="/onboarding" className="text-primary font-medium hover:underline">
              Finish store verification
            </Link>{' '}
            to start listing.
          </p>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Basics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <TextField
                  control={form.control}
                  name="title"
                  label="Title"
                  placeholder="e.g. DJI Mavic 3 Enterprise"
                />
                <TextareaField
                  control={form.control}
                  name="shortDescription"
                  label="Short description"
                  rows={2}
                  description="One or two sentences shown in listings and search results."
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <RichTextEditor
                          value={field.value ?? ''}
                          onChange={field.onChange}
                          invalid={Boolean(form.formState.errors.description)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Photos</CardTitle>
                <CardDescription>
                  Upload product photos. The first image becomes the primary image; the rest are
                  additional views (side, top, etc.).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ProductImageUpload
                  value={images}
                  onChange={handleImagesChange}
                  resourceId={product?.id ?? ''}
                  deferUpload={!product}
                  onPendingChange={setPendingFiles}
                />
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            {product ? (
              <Card>
                <CardHeader>
                  <CardTitle>Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <StatusBadge status={product.status} />
                  {product.moderationNote ? (
                    <p className="text-muted-foreground text-sm">{product.moderationNote}</p>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}
            <Card>
              <CardHeader>
                <CardTitle>Pricing and stock</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <NumberField control={form.control} name="priceMajor" label="Price" prefix="₦" />
                <NumberField
                  control={form.control}
                  name="compareAtPriceMajor"
                  label="Compare-at price (optional)"
                  prefix="₦"
                  description="Shown crossed out to highlight a discount."
                />
                <TextField control={form.control} name="sku" label="SKU" />
                <TextField
                  control={form.control}
                  name="serialNumber"
                  label="Drone serial number (optional)"
                  placeholder="e.g. 1581F5BKXXXX"
                  description="Manufacturer serial number for drones. Leave blank for non-drone products."
                />
                <div className="grid grid-cols-2 gap-3">
                  <NumberField control={form.control} name="quantity" label="In stock" />
                  <NumberField
                    control={form.control}
                    name="lowStockThreshold"
                    label="Low-stock alert"
                  />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Organisation</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <SelectField
                  control={form.control}
                  name="kind"
                  label="Product type"
                  options={KINDS}
                />
                <SelectField
                  control={form.control}
                  name="condition"
                  label="Condition"
                  options={CONDITIONS}
                />
                <TextField control={form.control} name="brand" label="Brand" />
                <CategoryField control={form.control} name="categoryIds" />
                <TagsField control={form.control} name="tags" />
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </Form>
  );
}

export function ProductForm({ productId }: { productId?: string }) {
  const { user } = useAuth();
  const existing = useVendorProduct(user?.vendorId, productId);
  if (!productId) return <Editor />;
  if (existing.isPending)
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  if (existing.isError)
    return (
      <ErrorState
        title="We could not load this product"
        description={getErrorMessage(existing.error)}
        onRetry={() => existing.refetch()}
      />
    );
  return <Editor product={existing.data} />;
}
