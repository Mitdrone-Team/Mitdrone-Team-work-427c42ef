'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@mitdrone/auth';
import {
  getErrorMessage,
  isApiError,
  useCreateProduct,
  useUpdateProduct,
  useVendorProduct,
} from '@mitdrone/sdk';
import { productFormSchema, type Product, type ProductFormValues } from '@mitdrone/types';
import {
  Button,
  Card,
  CardContent,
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
import { Upload, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';


import { CategoryField, NumberField, TagsField } from './form-parts';

import type { z } from 'zod';

import { applyApiError } from '@/lib/forms';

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

interface UploadedImage {
  id: string;
  url: string;
  publicId: string;
}

function CloudinaryUpload({
  value,
  onChange,
}: {
  value: UploadedImage[];
  onChange: (v: UploadedImage[]) => void;
}) {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

  const MAX_IMAGES = 5;
  const MAX_SIZE_MB = 5;

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    if (!cloudName || !uploadPreset) {
      toast.error('Cloudinary is not configured. Contact support.');
      return;
    }

    const next = [...value];
    for (const file of files) {
      if (next.length >= MAX_IMAGES) break;
      if (file.size > MAX_SIZE_MB * 1024 * 1024) {
        toast.error(`${file.name} exceeds ${MAX_SIZE_MB}MB limit.`);
        continue;
      }
      if (!file.type.startsWith('image/')) {
        toast.error(`${file.name} is not an image.`);
        continue;
      }

      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', uploadPreset);

        const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          toast.error(`Upload failed for ${file.name}`);
          continue;
        }

        const data = await res.json();
        next.push({
          id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          url: data.secure_url,
          publicId: data.public_id,
        });
      } catch {
        toast.error(`Upload failed for ${file.name}`);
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
          {value.length}/{MAX_IMAGES} images
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {value.map((img) => (
          <div key={img.id} className="relative aspect-square overflow-hidden rounded-lg border">
            <Image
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
        {value.length < MAX_IMAGES && (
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
      {value.length > 0 && (
        <p className="text-muted-foreground text-xs">
          Images are uploaded to Cloudinary and appear on the storefront after approval.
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
    serialNumber: p?.serialNumber ?? '',
    categoryIds: p?.categoryIds ?? [],
    priceMajor: p ? p.price.amount / 100 : undefined,
    compareAtPriceMajor: p?.compareAtPrice ? p.compareAtPrice.amount / 100 : undefined,
    sku: p?.inventory.sku ?? '',
    serialNumber: p?.specs?.['Serial number'] ?? '',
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
  const [images, setImages] = React.useState<UploadedImage[]>([]);
  const form = useForm<Input, unknown, ProductFormValues>({
    resolver: zodResolver(productFormSchema) as unknown as Resolver<
      Input,
      unknown,
      ProductFormValues
    >,
    defaultValues: toFormValues(product),
  });
  const notApproved = form.formState.errors.root?.message?.toLowerCase().includes('approved');

  const [imagePreviews, setImagePreviews] = useState<string[]>(
    (product?.images ?? []).map((img) => img.url),
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);
    const readers = fileArray.map(
      (file) =>
        new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
        }),
    );
    Promise.all(readers).then((dataUrls) => {
      const newPreviews = [...imagePreviews, ...dataUrls];
      setImagePreviews(newPreviews);
      const images = newPreviews.map((url, i) => ({
        url,
        alt: i === 0 ? form.getValues('title') || 'Primary image' : `View ${i + 1}`,
      }));
      form.setValue('images', images, { shouldDirty: true });
    });
  };

  const removeImage = (index: number) => {
    const newPreviews = imagePreviews.filter((_, i) => i !== index);
    setImagePreviews(newPreviews);
    const images = newPreviews.map((url, i) => ({
      url,
      alt: i === 0 ? form.getValues('title') || 'Primary image' : `View ${i + 1}`,
    }));
    form.setValue('images', images, { shouldDirty: true });
  };

  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-6"
        onSubmit={form.handleSubmit(async (values) => {
          try {
            if (product) await update.mutateAsync({ ...values, listingType: 'sale' });
            else await create.mutateAsync({ ...values, listingType: 'sale' });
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
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  aria-label="Upload product photos"
                  onChange={(e) => {
                    handleFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="size-4" /> Upload photos
                </Button>
                {imagePreviews.length > 0 ? (
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                    {imagePreviews.map((src, i) => (
                      <div
                        key={i}
                        className="relative aspect-square overflow-hidden rounded-lg border"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={i === 0 ? 'Primary image' : `View ${i + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">
                          {i === 0 ? 'Primary' : `View ${i + 1}`}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove image ${i + 1}`}
                          className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80"
                          onClick={() => removeImage(i)}
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    No photos selected. A placeholder will be used.
                  </p>
                )}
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
                {form.watch('kind') === 'drone' ? (
                  <TextField
                    control={form.control}
                    name="serialNumber"
                    label="Serial number"
                    placeholder="e.g. SN-1581F4K"
                    description="Manufacturer serial number for this drone (optional)."
                  />
                ) : null}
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
