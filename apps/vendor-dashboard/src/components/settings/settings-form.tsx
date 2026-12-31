'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ChangePasswordForm, useAuth } from '@mitdrone/auth';
import {
  applyApiError,
  getErrorMessage,
  useBackendFileDownload,
  useBackendFiles,
  useBackendOrgAddMember,
  useBackendOrgRemoveMember,
  useBackendRemoveFile,
  useBackendUploadFile,
  useUpdateVendorSettings,
  useVendorSettings,
} from '@mitdrone/sdk';
import {
  Button,
  Avatar,
  AvatarFallback,
  AvatarImage,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Form,
  Input,
  Label,
  PageHeader,
  RootError,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectField,
  Skeleton,
  StatusBadge,
  TextField,
  TextareaField,
  toast,
} from '@mitdrone/ui';
import { initials, NIGERIAN_STATES } from '@mitdrone/utils';
import { useState, type ChangeEvent } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';

import type { Vendor } from '@mitdrone/types';

const schema = z.object({
  name: z.string().min(2, 'Enter your store name'),
  description: z.string().min(20, 'Tell buyers a bit more (20+ characters)'),
  phone: z.string().min(10, 'Enter a valid phone number'),
  website: z.string().url('Enter a full URL, e.g. https://example.com').or(z.literal('')),
  city: z.string().min(2, 'Required'),
  state: z.string().min(2, 'Choose a state'),
  handlingDays: z.coerce.number().int().min(0, 'Must be 0 or more').max(30, 'Maximum is 30 days'),
  returnPolicy: z.string().min(10, 'Describe your return policy'),
});
type Input = z.input<typeof schema>;
type Values = z.output<typeof schema>;

function TeamMembers({ orgId }: { orgId: string }) {
  const add = useBackendOrgAddMember(orgId);
  const remove = useBackendOrgRemoveMember(orgId);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'CATALOG' | 'FULFILMENT' | 'COORDINATOR' | 'FINANCE'>(
    'COORDINATOR',
  );
  const [removeId, setRemoveId] = useState('');

  const addMember = async () => {
    try {
      await add.mutateAsync({ email, role });
      toast.success('Team member added');
      setEmail('');
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  const removeMember = async () => {
    try {
      await remove.mutateAsync(removeId);
      toast.success('Team member removed');
      setRemoveId('');
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Team</CardTitle>
        <CardDescription>Invite staff and manage their access.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[220px] flex-1 space-y-1.5">
            <Label htmlFor="member-email">Email</Label>
            <Input
              id="member-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@example.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="member-role">Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as typeof role)}>
              <SelectTrigger id="member-role" className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CATALOG">Catalog</SelectItem>
                <SelectItem value="FULFILMENT">Fulfilment</SelectItem>
                <SelectItem value="COORDINATOR">Coordinator</SelectItem>
                <SelectItem value="FINANCE">Finance</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button loading={add.isPending} disabled={!email} onClick={() => void addMember()}>
            Add member
          </Button>
        </div>
        <div className="flex flex-wrap items-end gap-2 border-t pt-4">
          <div className="min-w-[220px] flex-1 space-y-1.5">
            <Label htmlFor="member-remove">User ID</Label>
            <Input
              id="member-remove"
              value={removeId}
              onChange={(e) => setRemoveId(e.target.value)}
              placeholder="User ID to remove"
            />
          </div>
          <Button
            variant="outline"
            loading={remove.isPending}
            disabled={!removeId}
            onClick={() => void removeMember()}
          >
            Remove member
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Editor({ vendor, canEdit }: { vendor: Vendor; canEdit: boolean }) {
  const update = useUpdateVendorSettings(vendor.id);
  const uploadLogo = useBackendUploadFile();
  const form = useForm<Input, unknown, Values>({
    resolver: zodResolver(schema) as unknown as Resolver<Input, unknown, Values>,
    defaultValues: {
      name: vendor.name,
      description: vendor.description,
      phone: vendor.phone ?? '',
      website: vendor.website ?? '',
      city: vendor.city,
      state: vendor.state,
      handlingDays: vendor.shipping.handlingDays,
      returnPolicy: vendor.returnPolicy,
    },
  });

  const handleLogoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Choose a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Company logo must be 5 MB or smaller.');
      return;
    }
    try {
      const uploaded = await uploadLogo.mutateAsync({
        file,
        purpose: 'ORGANIZATION_DOCUMENT',
        resourceId: vendor.id,
      });
      await update.mutateAsync({ logoUrl: uploaded.url });
      toast.success('Company logo updated');
    } catch (error) {
      toast.error(`Logo upload failed: ${getErrorMessage(error)}`);
    }
  };

  return (
    <Form {...form}>
      <form
        className="space-y-6"
        noValidate
        onSubmit={form.handleSubmit(async (values) => {
          try {
            await update.mutateAsync(values);
            toast.success('Settings saved');
          } catch (e) {
            applyApiError(form, e);
          }
        })}
      >
        <RootError message={form.formState.errors.root?.message} />
        {!canEdit ? (
          <p role="status" className="bg-muted rounded-lg border p-3 text-sm">
            You have view-only access. Ask the store owner to change settings.
          </p>
        ) : null}
        <fieldset disabled={!canEdit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Store profile</CardTitle>
              <CardDescription>Shown on your public store page.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-4">
                <Avatar className="size-16 border">
                  {vendor.logoUrl ? <AvatarImage src={vendor.logoUrl} alt="" /> : null}
                  <AvatarFallback>{initials(vendor.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-56 flex-1 space-y-1.5">
                  <Label htmlFor="vendor-logo">Company logo</Label>
                  <Input
                    id="vendor-logo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => void handleLogoUpload(event)}
                    disabled={!canEdit || uploadLogo.isPending || update.isPending}
                  />
                  <p className="text-muted-foreground text-xs">
                    JPG, PNG, or WebP. Maximum file size 5 MB.
                  </p>
                </div>
              </div>
              <TextField control={form.control} name="name" label="Store name" />
              <TextareaField control={form.control} name="description" label="About your store" />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField control={form.control} name="phone" label="Phone" type="tel" />
                <TextField
                  control={form.control}
                  name="website"
                  label="Website (optional)"
                  type="url"
                />
                <TextField control={form.control} name="city" label="City" />
                <SelectField
                  control={form.control}
                  name="state"
                  label="State"
                  options={NIGERIAN_STATES}
                />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Shipping and returns</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <TextField
                control={form.control}
                name="handlingDays"
                label="Handling time (business days)"
                inputMode="numeric"
                description="How long you need to pack and ship an order."
              />
              <TextareaField
                control={form.control}
                name="returnPolicy"
                label="Return policy"
                rows={3}
              />
            </CardContent>
          </Card>
        </fieldset>
        {canEdit ? (
          <Button type="submit" loading={form.formState.isSubmitting}>
            Save settings
          </Button>
        ) : null}
      </form>
    </Form>
  );
}

/** Defensively extracts file rows from a files-list response (live shape is undocumented). */
function extractDocuments(response: unknown): { id: string; fileName: string; status?: string }[] {
  const record = (response ?? {}) as Record<string, unknown>;
  const list: unknown[] = Array.isArray(response)
    ? response
    : Array.isArray(record.files)
      ? (record.files as unknown[])
      : Array.isArray(record.data)
        ? (record.data as unknown[])
        : [];
  const out: { id: string; fileName: string; status?: string }[] = [];
  for (const item of list) {
    if (typeof item !== 'object' || item === null) continue;
    const r = item as Record<string, unknown>;
    const id = typeof r.id === 'string' ? r.id : typeof r.fileId === 'string' ? r.fileId : '';
    if (!id) continue;
    out.push({
      id,
      fileName:
        typeof r.fileName === 'string'
          ? r.fileName
          : typeof r.name === 'string'
            ? r.name
            : 'Document',
      status: typeof r.status === 'string' ? r.status : undefined,
    });
  }
  return out;
}

/** Organization documents via the backend files API (ORGANIZATION_DOCUMENT uploads). */
export function OrganizationDocuments({ orgId }: { orgId: string }) {
  const files = useBackendFiles({ purpose: 'ORGANIZATION_DOCUMENT', resourceId: orgId });
  const uploadFile = useBackendUploadFile();
  const download = useBackendFileDownload();
  const remove = useBackendRemoveFile();
  const documents = extractDocuments(files.data);

  const MAX_SIZE_MB = 10;
  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

  const handleSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    for (const file of selected) {
      if (file.size > MAX_SIZE_MB * 1024 * 1024) {
        toast.error(`${file.name} exceeds ${MAX_SIZE_MB}MB limit.`);
        continue;
      }
      if (!ALLOWED_TYPES.includes(file.type)) {
        toast.error(`${file.name} must be a JPG, PNG, WebP or PDF.`);
        continue;
      }
      try {
        await uploadFile.mutateAsync({
          file,
          purpose: 'ORGANIZATION_DOCUMENT',
          resourceId: orgId,
        });
        toast.success(`${file.name} uploaded`);
      } catch (err) {
        toast.error(`Upload failed for ${file.name}: ${getErrorMessage(err)}`);
      }
    }
    e.target.value = '';
    void files.refetch();
  };

  const openDownload = async (id: string) => {
    try {
      const result = (await download.mutateAsync(id)) as Record<string, unknown>;
      const nested = (result.file ?? {}) as Record<string, unknown>;
      const url = [result.url, result.downloadUrl, nested.url, nested.publicUrl].find(
        (v): v is string => typeof v === 'string' && v.length > 0,
      );
      if (url) window.open(url, '_blank', 'noopener');
      else toast.error('Download link unavailable.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const removeDocument = async (id: string) => {
    try {
      await remove.mutateAsync(id);
      toast.success('Document removed');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Organization documents</CardTitle>
        <CardDescription>
          Registration and compliance documents for your organization. JPG, PNG, WebP or PDF up to
          10MB.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <label className="hover:border-primary flex cursor-pointer items-center justify-center rounded-lg border border-dashed px-4 py-3 text-sm transition-colors">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            multiple
            className="sr-only"
            onChange={handleSelect}
            disabled={uploadFile.isPending}
          />
          {uploadFile.isPending ? 'Uploading…' : 'Upload documents'}
        </label>
        {files.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : files.isError ? (
          <p role="alert">{getErrorMessage(files.error)}</p>
        ) : documents.length === 0 ? (
          <p className="text-muted-foreground text-sm">No documents uploaded yet.</p>
        ) : (
          <ul className="space-y-2">
            {documents.map((doc) => (
              <li
                key={doc.id}
                className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{doc.fileName}</p>
                  {doc.status ? (
                    <p className="text-muted-foreground text-xs">{doc.status}</p>
                  ) : null}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    loading={download.isPending}
                    onClick={() => void openDownload(doc.id)}
                  >
                    Download
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    loading={remove.isPending}
                    onClick={() => void removeDocument(doc.id)}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function SettingsView() {
  const { user, can } = useAuth();
  const vendor = useVendorSettings(user?.vendorId);
  return (
    <>
      <PageHeader
        title="Settings"
        description="Store profile, shipping and policies."
        actions={vendor.data ? <StatusBadge status={vendor.data.status} /> : undefined}
      />
      {vendor.isPending ? (
        <Skeleton className="h-96 w-full" />
      ) : vendor.isError ? (
        <ErrorState description={getErrorMessage(vendor.error)} onRetry={() => vendor.refetch()} />
      ) : (
        <Editor vendor={vendor.data} canEdit={can('vendor.settings.edit')} />
      )}
      {user?.vendorId ? <TeamMembers orgId={user.vendorId} /> : null}
      {user?.vendorId ? <OrganizationDocuments orgId={user.vendorId} /> : null}
      <ChangePasswordForm />
    </>
  );
}
