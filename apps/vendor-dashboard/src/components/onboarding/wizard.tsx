'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@mitdrone/auth';
import {
  applyApiError,
  getErrorMessage,
  useSaveKyc,
  useSubmitKyc,
  useUpdateBank,
  useUpdateVendorSettings,
  useVendorKyc,
  useVendorSettings,
} from '@mitdrone/sdk';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  Form,
  PageHeader,
  RootError,
  SelectField,
  Skeleton,
  TextField,
  TextareaField,
  cn,
  toast,
} from '@mitdrone/ui';
import { NIGERIAN_STATES } from '@mitdrone/utils';
import {
  Building2,
  CheckCircle2,
  Circle,
  Clock,
  CreditCard,
  FileCheck2,
  IdCard,
  ShieldCheck,
  Store,
  Truck,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import type { BankDetails, KYCDocumentType, Vendor, VendorKYC, VendorType } from '@mitdrone/types';

import { OrganizationDocuments } from '@/components/settings/settings-form';
import { env } from '@/lib/env';

const STEPS = [
  { label: 'Shop Information', icon: Store },
  { label: 'Business Information', icon: Building2 },
  { label: 'Identity & Documents', icon: IdCard },
  { label: 'Shipping & Operations', icon: Truck },
  { label: 'Payment Information', icon: CreditCard },
] as const;
const VENDOR_TYPES: { value: VendorType; label: string }[] = [
  { value: 'dealer', label: 'Drone Dealer' },
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'importer', label: 'Importer' },
  { value: 'individual_seller', label: 'Individual Seller' },
  { value: 'service_provider', label: 'Service Provider' },
  { value: 'renter', label: 'Rental Provider' },
];
const BANKS = ['Access Bank', 'First Bank', 'GTBank', 'Kuda', 'UBA', 'Zenith Bank'];
const COUNTRIES = ['Nigeria', 'Ghana', 'Kenya', 'South Africa', 'United Kingdom', 'United States'];
const DOCS: { type: KYCDocumentType; label: string; required: boolean; hint: string }[] = [
  {
    type: 'cac_certificate',
    label: 'CAC certificate',
    required: true,
    hint: 'Business registration (or RC number document)',
  },
  {
    type: 'government_id',
    label: 'Director or owner ID',
    required: true,
    hint: 'NIN slip, passport or driver’s licence',
  },
  {
    type: 'ncaa_permit',
    label: 'NCAA permit',
    required: false,
    hint: 'Recommended for drone operators and dealers',
  },
  {
    type: 'proof_of_address',
    label: 'Proof of address',
    required: false,
    hint: 'Utility bill from the last 3 months',
  },
  { type: 'tax_id', label: 'Tax ID (TIN)', required: false, hint: 'Optional' },
];

const profileSchema = z.object({
  name: z.string().min(2, 'Enter your store name'),
  description: z.string().min(20, 'Tell buyers a bit more (20+ characters)'),
  returnPolicy: z.string().min(10, 'Describe your return policy'),
});
const businessSchema = z
  .object({
    legalName: z.string().min(2, 'Enter your business or shop name'),
    type: z.enum([
      'individual_seller',
      'dealer',
      'importer',
      'manufacturer',
      'service_provider',
      'renter',
    ]),
    businessRegistrationType: z.enum(['registered_business', 'individual']),
    registrationNumber: z.string().optional(),
    businessEmail: z.string().email('Enter a valid business email'),
    phone: z.string().min(10, 'Enter a valid business phone number'),
    website: z.string().optional(),
    addressLine1: z.string().min(3, 'Enter your street address'),
    addressLine2: z.string().optional(),
    city: z.string().min(2, 'Enter your city'),
    state: z.string().min(2, 'Choose a state'),
    country: z.string().min(2, 'Enter your country'),
    postalCode: z.string().optional(),
    contactName: z.string().min(2, 'Enter the primary contact name'),
    contactRole: z.string().min(2, 'Enter the contact role or position'),
    contactEmail: z.string().email('Enter a valid contact email'),
    contactPhone: z.string().min(10, 'Enter a valid contact phone number'),
  })
  .superRefine((values, context) => {
    if (
      values.businessRegistrationType === 'registered_business' &&
      !values.registrationNumber?.trim()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['registrationNumber'],
        message: 'Enter your CAC registration number.',
      });
    }
  });
const bankSchema = z.object({
  bankName: z.string().min(2, 'Choose your bank'),
  accountName: z.string().min(2, 'Required'),
  accountNumber: z.string().regex(/^\d{10}$/, 'Account number must be 10 digits'),
});

const hasRequiredDocs = (kyc: VendorKYC) =>
  DOCS.filter((d) => d.required).every((d) => kyc.documents.some((x) => x.type === d.type));
const profileDone = (v: Vendor) =>
  v.name.length >= 2 && v.description.length >= 20 && v.returnPolicy.length >= 10;

function ProfileStep({ vendor, onDone }: { vendor: Vendor; onDone: () => void }) {
  const update = useUpdateVendorSettings(vendor.id);
  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: vendor.name,
      description: vendor.description,
      returnPolicy: vendor.returnPolicy,
    },
  });
  return (
    <Form {...form}>
      <form
        className="space-y-4"
        noValidate
        onSubmit={form.handleSubmit(async (v) => {
          try {
            await update.mutateAsync(v);
            toast.success('Store profile saved');
            onDone();
          } catch (e) {
            applyApiError(form, e);
          }
        })}
      >
        <RootError message={form.formState.errors.root?.message} />
        <TextField control={form.control} name="name" label="Store name" />
        <TextareaField
          control={form.control}
          name="description"
          label="About your store"
          description="Shown on your public store page."
        />
        <TextareaField control={form.control} name="returnPolicy" label="Return policy" rows={3} />
        <Button type="submit" loading={form.formState.isSubmitting}>
          Save and continue
        </Button>
      </form>
    </Form>
  );
}

function DocRow({
  doc,
  kyc,
  vendorId,
}: {
  doc: (typeof DOCS)[number];
  kyc: VendorKYC;
  vendorId: string;
}) {
  const save = useSaveKyc(vendorId);
  const input = useRef<HTMLInputElement>(null);
  const existing = kyc.documents.find((d) => d.type === doc.type);
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
      <FileCheck2
        className={cn('size-5', existing ? 'text-success' : 'text-muted-foreground')}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">
          {doc.label} {doc.required ? <Badge variant="secondary">Required</Badge> : null}
        </p>
        <p className="text-muted-foreground truncate text-xs">
          {existing ? existing.fileName : doc.hint}
        </p>
      </div>
      <input
        ref={input}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg"
        className="sr-only"
        aria-label={`Upload ${doc.label}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          // Mock: only the file name is sent. A real backend would receive the upload.
          const documents = [
            ...kyc.documents
              .filter((d) => d.type !== doc.type)
              .map((d) => ({ type: d.type, fileName: d.fileName })),
            { type: doc.type, fileName: file.name },
          ];
          save.mutate(
            { documents },
            {
              onSuccess: () => toast.success(`${doc.label} uploaded`),
              onError: (err) => toast.error(getErrorMessage(err)),
            },
          );
          e.target.value = '';
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        loading={save.isPending}
        onClick={() => input.current?.click()}
      >
        <Upload /> {existing ? 'Replace' : 'Upload'}
      </Button>
    </li>
  );
}

function BusinessStep({
  vendor,
  kyc,
  onDone,
}: {
  vendor: Vendor;
  kyc: VendorKYC;
  onDone: () => void;
}) {
  const update = useUpdateVendorSettings(vendor.id);
  const saveKyc = useSaveKyc(vendor.id);
  const form = useForm<z.infer<typeof businessSchema>>({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      legalName: kyc.legalName,
      type: vendor.type,
      businessRegistrationType: vendor.businessRegistrationType ?? 'registered_business',
      registrationNumber: kyc.registrationNumber ?? '',
      businessEmail: vendor.businessEmail ?? vendor.email,
      phone: vendor.phone ?? '',
      website: vendor.website ?? '',
      addressLine1: vendor.addressLine1 ?? '',
      addressLine2: vendor.addressLine2 ?? '',
      city: vendor.city,
      state: vendor.state,
      country: vendor.country || 'Nigeria',
      postalCode: vendor.postalCode ?? '',
      contactName: vendor.primaryContact?.fullName ?? '',
      contactRole: vendor.primaryContact?.role ?? '',
      contactEmail: vendor.primaryContact?.email ?? vendor.businessEmail ?? vendor.email,
      contactPhone: vendor.primaryContact?.phone ?? vendor.phone ?? '',
    },
  });
  const save = async (values: z.infer<typeof businessSchema>, continueToDocuments: boolean) => {
    try {
      await Promise.all([
        update.mutateAsync({
          type: values.type,
          businessEmail: values.businessEmail,
          businessRegistrationType: values.businessRegistrationType,
          phone: values.phone,
          website: values.website,
          addressLine1: values.addressLine1,
          addressLine2: values.addressLine2,
          city: values.city,
          state: values.state,
          country: values.country,
          postalCode: values.postalCode,
          primaryContact: {
            fullName: values.contactName,
            role: values.contactRole,
            email: values.contactEmail,
            phone: values.contactPhone,
          },
        }),
        saveKyc.mutateAsync({
          legalName: values.legalName,
          registrationNumber: values.registrationNumber ?? '',
        }),
      ]);
      toast.success(continueToDocuments ? 'Business information saved' : 'Draft saved');
      if (continueToDocuments) onDone();
    } catch (error) {
      applyApiError(form, error);
      toast.error(getErrorMessage(error));
    }
  };
  return (
    <Form {...form}>
      <form
        className="space-y-5"
        noValidate
        onSubmit={form.handleSubmit((values) => save(values, true))}
      >
        <div className="border-b pb-3">
          <h2 className="text-xl font-semibold">Business Information</h2>
          <p className="text-muted-foreground text-sm">Tell us about your business</p>
        </div>
        <RootError message={form.formState.errors.root?.message} />
        <div className="grid gap-4 lg:grid-cols-3">
          <TextField control={form.control} name="legalName" label="Business / Shop Name" />
          <SelectField
            control={form.control}
            name="type"
            label="Vendor Type"
            options={VENDOR_TYPES}
          />
          <SelectField
            control={form.control}
            name="businessRegistrationType"
            label="Business Registration Type"
            options={[
              { value: 'registered_business', label: 'Registered Business' },
              { value: 'individual', label: 'Individual' },
            ]}
          />
          <TextField
            control={form.control}
            name="registrationNumber"
            label="CAC Registration Number"
            description="Optional if you are an individual seller."
          />
          <TextField
            control={form.control}
            name="businessEmail"
            label="Business Email"
            type="email"
          />
          <TextField control={form.control} name="phone" label="Business Phone Number" type="tel" />
          <TextField control={form.control} name="website" label="Website (Optional)" />
        </div>
        <fieldset className="space-y-4">
          <legend className="bg-muted/40 w-full border-y px-2 py-1.5 text-sm font-semibold">
            Business Address
          </legend>
          <div className="grid gap-4 lg:grid-cols-3">
            <TextField control={form.control} name="addressLine1" label="Address Line 1" />
            <TextField
              control={form.control}
              name="addressLine2"
              label="Address Line 2 (Optional)"
            />
            <TextField control={form.control} name="city" label="City" />
            <SelectField
              control={form.control}
              name="state"
              label="State"
              options={NIGERIAN_STATES}
            />
            <SelectField
              control={form.control}
              name="country"
              label="Country"
              options={COUNTRIES}
            />
            <TextField control={form.control} name="postalCode" label="Postal Code (Optional)" />
          </div>
        </fieldset>
        <fieldset className="space-y-4">
          <legend className="bg-muted/40 w-full border-y px-2 py-1.5 text-sm font-semibold">
            Primary Contact Person
          </legend>
          <div className="grid gap-4 lg:grid-cols-4">
            <TextField control={form.control} name="contactName" label="Full Name" />
            <TextField control={form.control} name="contactRole" label="Role / Position" />
            <TextField
              control={form.control}
              name="contactEmail"
              label="Contact Email"
              type="email"
            />
            <TextField
              control={form.control}
              name="contactPhone"
              label="Contact Phone"
              type="tel"
            />
          </div>
        </fieldset>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <Button
            type="button"
            variant="outline"
            loading={update.isPending || saveKyc.isPending}
            onClick={form.handleSubmit((values) => save(values, false))}
          >
            Save Draft
          </Button>
          <Button
            type="submit"
            loading={form.formState.isSubmitting || update.isPending || saveKyc.isPending}
          >
            Continue to Documents <FileCheck2 />
          </Button>
        </div>
      </form>
    </Form>
  );
}

function DocumentsStep({
  vendorId,
  kyc,
  onDone,
}: {
  vendorId: string;
  kyc: VendorKYC;
  onDone: () => void;
}) {
  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-sm">
        Upload the documents needed to verify your business and identity.
      </p>
      <ul className="space-y-2">
        {DOCS.map((d) => (
          <DocRow key={d.type} doc={d} kyc={kyc} vendorId={vendorId} />
        ))}
      </ul>
      <Button disabled={!hasRequiredDocs(kyc)} onClick={onDone}>
        Continue to shipping
      </Button>
      {!hasRequiredDocs(kyc) ? (
        <p className="text-muted-foreground text-xs">
          Upload the required CAC certificate and owner ID to continue.
        </p>
      ) : null}
    </div>
  );
}

function ShippingStep({ vendor, onDone }: { vendor: Vendor; onDone: () => void }) {
  const update = useUpdateVendorSettings(vendor.id);
  const form = useForm<{ handlingDays: number }>({
    defaultValues: { handlingDays: vendor.shipping?.handlingDays ?? 2 },
  });
  return (
    <Form {...form}>
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit(async ({ handlingDays }) => {
          try {
            await update.mutateAsync({ handlingDays });
            toast.success('Shipping and operations saved');
            onDone();
          } catch (e) {
            toast.error(getErrorMessage(e));
          }
        })}
      >
        <p className="text-muted-foreground text-sm">
          Set how quickly you prepare orders for dispatch. Shipping regions and rates can be managed
          in Settings.
        </p>
        <TextField
          control={form.control}
          name="handlingDays"
          label="Order handling time (days)"
          type="number"
        />
        <Button type="submit" loading={form.formState.isSubmitting}>
          Save and continue
        </Button>
      </form>
    </Form>
  );
}

function BankStep({ vendor, onDone }: { vendor: Vendor; onDone: () => void }) {
  const update = useUpdateBank(vendor.id);
  const form = useForm<BankDetails>({
    resolver: zodResolver(bankSchema),
    defaultValues: {
      bankName: vendor.bank?.bankName ?? '',
      accountName: vendor.bank?.accountName ?? '',
      accountNumber: vendor.bank?.accountNumber ?? '',
    },
  });
  return (
    <Form {...form}>
      <form
        className="space-y-4"
        noValidate
        onSubmit={form.handleSubmit(async (v) => {
          try {
            await update.mutateAsync(v);
            toast.success('Payout details saved');
            onDone();
          } catch (e) {
            applyApiError(form, e);
          }
        })}
      >
        <RootError message={form.formState.errors.root?.message} />
        <SelectField
          control={form.control}
          name="bankName"
          label="Bank"
          options={BANKS}
          placeholder="Choose your bank"
        />
        <TextField
          control={form.control}
          name="accountName"
          label="Account name"
          description="Must match your registered business name."
        />
        <TextField
          control={form.control}
          name="accountNumber"
          label="Account number"
          inputMode="numeric"
        />
        <Button type="submit" loading={form.formState.isSubmitting}>
          Save and continue
        </Button>
      </form>
    </Form>
  );
}

function ReviewStep({ vendor, kyc }: { vendor: Vendor; kyc: VendorKYC }) {
  const submit = useSubmitKyc(vendor.id);
  const checks = [
    ['Store profile', profileDone(vendor)],
    ['Business verification and documents', kyc.legalName.length >= 2 && hasRequiredDocs(kyc)],
    ['Payout details', Boolean(vendor.bank)],
  ] as const;
  const ready = checks.every(([, ok]) => ok);
  return (
    <div className="space-y-5">
      <ul className="space-y-2">
        {checks.map(([label, ok]) => (
          <li key={label} className="flex items-center gap-2 text-sm">
            {ok ? (
              <CheckCircle2 className="text-success size-5" aria-hidden="true" />
            ) : (
              <Clock className="text-warning size-5" aria-hidden="true" />
            )}
            <span>{label}</span>
            <span className="sr-only">{ok ? 'complete' : 'incomplete'}</span>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground text-sm">
        We review verification within two business days. You will be able to list products once
        approved.
      </p>
      <Button
        disabled={!ready}
        loading={submit.isPending}
        onClick={() =>
          submit.mutate(undefined, {
            onSuccess: () => toast.success('Submitted for review'),
            onError: (e) => toast.error(getErrorMessage(e)),
          })
        }
      >
        Submit for review
      </Button>
    </div>
  );
}

export function OnboardingWizard() {
  const { user, can } = useAuth();
  const vendorQ = useVendorSettings(user?.vendorId);
  const kycQ = useVendorKyc(user?.vendorId);
  const [step, setStep] = useState<number>();
  const vendor = vendorQ.data;
  const kyc = kycQ.data;

  if (vendorQ.isError || kycQ.isError) {
    return (
      <ErrorState
        description={getErrorMessage(vendorQ.error ?? kycQ.error)}
        onRetry={() => {
          void vendorQ.refetch();
          void kycQ.refetch();
        }}
      />
    );
  }
  if (!user?.vendorId) return <Link href="/application">Start your seller application</Link>;
  if (!vendor || !kyc)
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  // Live verification follows the reviewed organization application. Only the
  // demo API accepts a separate document and bank details wizard.
  if (env.NEXT_PUBLIC_ENABLE_MOCKS === 'false') {
    const approved = kyc.status === 'verified';
    const suspended = vendor.status === 'suspended';
    const revise = !suspended && (kyc.status === 'rejected' || kyc.status === 'in_progress');
    const heading = suspended
      ? 'Store suspended'
      : approved
        ? 'Your store is live'
        : revise
          ? 'Changes requested'
          : 'Under review';
    return (
      <>
        <section className="bg-card space-y-4 rounded-xl border p-6" role="status">
          {approved ? (
            <CheckCircle2 className="text-success size-8" aria-hidden />
          ) : (
            <FileCheck2 className="size-8" aria-hidden />
          )}
          <h1 className="text-2xl font-semibold">{heading}</h1>
          <p className="font-medium">{kyc.legalName}</p>
          <p>
            {suspended
              ? 'Contact Mitdrone support to resolve this.'
              : approved
                ? 'Your seller application has been verified. You can now list products.'
                : revise
                  ? kyc.rejectionReason || 'The store owner can review and update the application.'
                  : 'Your application is awaiting a decision from the review team.'}
          </p>
          {approved ? (
            <Button asChild>
              <Link href="/products/new">Add product</Link>
            </Button>
          ) : !suspended && can('vendor.settings.edit') ? (
            <Button asChild>
              <Link href="/application">{revise ? 'Update application' : 'View application'}</Link>
            </Button>
          ) : null}
        </section>
        {!suspended && can('vendor.settings.edit') && <OrganizationDocuments orgId={vendor.id} />}
      </>
    );
  }
  const businessDone = Boolean(
    kyc.legalName &&
    vendor.businessEmail &&
    vendor.businessRegistrationType &&
    (vendor.businessRegistrationType === 'individual' || kyc.registrationNumber) &&
    vendor.phone &&
    vendor.addressLine1 &&
    vendor.city &&
    vendor.state &&
    vendor.primaryContact?.fullName &&
    vendor.primaryContact.role &&
    vendor.primaryContact.email &&
    vendor.primaryContact.phone,
  );
  const current =
    step ??
    (!profileDone(vendor)
      ? 0
      : !businessDone
        ? 1
        : !hasRequiredDocs(kyc)
          ? 2
          : !vendor.bank
            ? 4
            : 3);
  const completed = [
    profileDone(vendor),
    businessDone,
    hasRequiredDocs(kyc),
    (vendor.shipping?.handlingDays ?? 0) > 0,
    Boolean(vendor.bank),
  ];
  const displayedProgress = Math.min(
    STEPS.length,
    completed.filter(Boolean).length + (completed[current] ? 0 : 1),
  );

  if (vendor.status === 'approved') {
    return (
      <div className="bg-success/5 space-y-4 rounded-xl border p-6" role="status">
        <CheckCircle2 className="text-success size-8" aria-hidden="true" />
        <h1 className="text-2xl font-semibold">Your store is live</h1>
        <p className="text-muted-foreground">
          Verification is complete. You can list products and receive orders.
        </p>
        <Button asChild>
          <Link href="/products/new">Add your first product</Link>
        </Button>
      </div>
    );
  }
  if (vendor.status === 'pending_review') {
    return (
      <div className="bg-card space-y-4 rounded-xl border p-6" role="status">
        <Clock className="text-warning size-8" aria-hidden="true" />
        <h1 className="text-2xl font-semibold">Under review</h1>
        <p className="text-muted-foreground">
          Thanks for submitting. We will email you as soon as a decision is made. This usually takes
          up to two business days.
        </p>
        <Button asChild variant="outline">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    );
  }
  if (vendor.status === 'suspended')
    return (
      <div role="alert" className="border-destructive/30 bg-destructive/5 rounded-xl border p-6">
        <h1 className="text-2xl font-semibold">Store suspended</h1>
        <p className="text-muted-foreground">Contact Mitdrone support to resolve this.</p>
      </div>
    );

  const owner = can('vendor.settings.edit');
  return (
    <>
      <PageHeader
        title="Vendor Verification"
        description="Complete your business details to start selling on Mitdrone."
      />
      {vendor.status === 'rejected' && kyc.rejectionReason ? (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/5 rounded-lg border p-4 text-sm"
        >
          <p className="font-medium">Your last submission was not approved</p>
          <p className="text-muted-foreground">{kyc.rejectionReason}</p>
        </div>
      ) : null}
      {!owner ? (
        <p role="status" className="bg-muted rounded-lg border p-4 text-sm">
          Only the store owner can complete verification.
        </p>
      ) : (
        <>
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Verification progress</span>
            <span className="text-muted-foreground">{displayedProgress} of 5 steps completed</span>
          </div>
          <div
            className="bg-muted h-2 overflow-hidden rounded-full"
            role="progressbar"
            aria-label="Verification progress"
            aria-valuemin={0}
            aria-valuemax={5}
            aria-valuenow={displayedProgress}
          >
            <div
              className="bg-primary h-full rounded-full transition-all"
              style={{ width: `${displayedProgress * 20}%` }}
            />
          </div>
          <div className="overflow-x-auto pb-2">
            <ol
              className="before:bg-border relative flex min-w-[900px] items-start justify-between before:absolute before:left-[8%] before:right-[8%] before:top-5 before:h-px before:content-['']"
              aria-label="Verification steps"
            >
              {STEPS.map(({ label, icon: StepIcon }, i) => {
                const active = current === i;
                const done = completed[i];
                const status = done ? 'Completed' : active ? 'In Progress' : 'Pending';
                const StatusIcon = done ? CheckCircle2 : active ? Clock : Circle;
                return (
                  <li key={label} className="relative z-10 flex-1">
                    <button
                      type="button"
                      onClick={() => setStep(i)}
                      aria-current={active ? 'step' : undefined}
                      className="group flex w-full flex-col items-center gap-1.5 px-2 text-center"
                    >
                      <span className="bg-background flex items-center gap-2 px-1">
                        <span
                          className={cn(
                            'flex size-8 items-center justify-center rounded-full border text-sm',
                            done || active
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-muted-foreground/40 text-muted-foreground',
                          )}
                        >
                          {i + 1}
                        </span>
                        <span
                          className={cn(
                            'bg-background flex size-10 items-center justify-center rounded-full border',
                            active
                              ? 'border-primary text-primary ring-primary/15 ring-2'
                              : done
                                ? 'border-success text-success'
                                : 'border-muted-foreground/40 text-muted-foreground',
                          )}
                        >
                          <StepIcon className="size-5" strokeWidth={1.8} aria-hidden="true" />
                        </span>
                      </span>
                      <span className={cn('text-sm', active && 'text-foreground font-semibold')}>
                        {label}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 text-xs',
                          done
                            ? 'text-success'
                            : active
                              ? 'text-foreground'
                              : 'text-muted-foreground',
                        )}
                      >
                        <StatusIcon className="size-3.5" strokeWidth={2} aria-hidden="true" />
                        {status}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_270px]">
            <section
              aria-label={STEPS[current]?.label}
              className="bg-card min-w-0 rounded-xl border p-4 sm:p-6"
            >
              {current === 0 ? <ProfileStep vendor={vendor} onDone={() => setStep(1)} /> : null}
              {current === 1 ? (
                <BusinessStep vendor={vendor} kyc={kyc} onDone={() => setStep(2)} />
              ) : null}
              {current === 2 ? (
                <DocumentsStep vendorId={vendor.id} kyc={kyc} onDone={() => setStep(3)} />
              ) : null}
              {current === 3 ? <ShippingStep vendor={vendor} onDone={() => setStep(4)} /> : null}
              {current === 4 ? (
                <div className="space-y-5">
                  <h2 className="text-lg font-semibold">Payment Information</h2>
                  <BankStep vendor={vendor} onDone={() => setStep(4)} />
                  <div className="border-t pt-5">
                    <ReviewStep vendor={vendor} kyc={kyc} />
                  </div>
                </div>
              ) : null}
            </section>
            <aside className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-3 text-base">
                    <span className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-full">
                      <ShieldCheck className="size-6" />
                    </span>
                    Why we verify vendors
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="text-muted-foreground list-disc space-y-2 pl-5 text-sm">
                    <li>Build buyer trust</li>
                    <li>Confirm genuine vendors</li>
                    <li>Protect the marketplace</li>
                  </ul>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Verification checklist</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3 text-sm">
                    {[
                      ['Business details provided', businessDone],
                      ['Identity documents uploaded', hasRequiredDocs(kyc)],
                      ['Payment details added', Boolean(vendor.bank)],
                    ].map(([label, done]) => (
                      <li key={String(label)} className="flex items-start gap-2">
                        {done ? (
                          <CheckCircle2 className="text-success mt-0.5 size-4 shrink-0" />
                        ) : (
                          <Circle className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                        )}
                        <span>{label}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </aside>
          </div>
        </>
      )}
    </>
  );
}
