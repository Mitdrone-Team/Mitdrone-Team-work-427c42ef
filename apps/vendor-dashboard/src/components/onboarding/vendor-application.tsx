'use client';

import { api, getErrorMessage } from '@mitdrone/sdk';
import { Button, Input, Label, Textarea } from '@mitdrone/ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import type { ApplicationDto, BusinessType, Capability } from '@mitdrone/types';

const steps = ['Shop information', 'Business information', 'Catalog information', 'Review'];
const businessTypes = [
  'INDIVIDUAL_SELLER',
  'REGISTERED_COMPANY',
  'DISTRIBUTOR',
  'MANUFACTURER',
] as const;
const capabilities = ['SALES', 'RENTALS', 'TRAINING'] as const;
const initialFields = {
  name: '',
  businessEmail: '',
  phone: '',
  ownerFullName: '',
  businessAddress: '',
  location: '',
  businessType: 'INDIVIDUAL_SELLER' as BusinessType,
  businessRegistrationDetails: '',
  productCategories: '',
  description: '',
  capabilities: ['SALES'] as Capability[],
};
type Fields = typeof initialFields;
type State = Awaited<ReturnType<typeof api.backend.organizations.vendorApplication>>;
type TextField = Exclude<keyof Fields, 'capabilities' | 'businessType'>;

function readFields(state: State): Fields {
  const application = state.application;
  const source = state.draft?.details ?? {
    ...application,
    ...application?.application.details,
  };
  return {
    ...initialFields,
    ...Object.fromEntries(
      Object.keys(initialFields).flatMap((key) => {
        const value = source[key as keyof typeof source];
        return typeof value === 'string' ? [[key, value]] : [];
      }),
    ),
    capabilities: Array.isArray(source.capabilities)
      ? source.capabilities.filter((value): value is Capability =>
          capabilities.some((capability) => capability === value),
        )
      : initialFields.capabilities,
    productCategories: Array.isArray(source.productCategories)
      ? source.productCategories.join(', ')
      : typeof source.productCategories === 'string'
        ? source.productCategories
        : '',
  } as Fields;
}

export function VendorApplication() {
  const [state, setState] = useState<State>();
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void api.backend.organizations.vendorApplication().then(
      (result) => {
        if (active) setState(result);
      },
      (error: unknown) => {
        if (active) setLoadError(getErrorMessage(error));
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <section className="space-y-6">
      <header>
        <a href="/sell" className="text-primary text-sm underline">
          Selling on Mitdrone
        </a>
        <h1 className="text-3xl font-semibold">Vendor application</h1>
      </header>
      {loadError ? (
        <div role="alert">
          <p>{loadError}</p>
          <Button
            onClick={() => {
              setLoadError('');
              setAttempt(attempt + 1);
            }}
          >
            Retry
          </Button>
        </div>
      ) : state ? (
        <ApplicationSteps state={state} />
      ) : (
        <p role="status">Loading your application…</p>
      )}
    </section>
  );
}

function ApplicationSteps({ state }: { state: State }) {
  const [fields, setFields] = useState(() => readFields(state));
  const [application, setApplication] = useState(state.application);
  const [step, setStep] = useState(state.draft?.step ?? 0);
  const [version, setVersion] = useState(state.draft?.version ?? 0);
  const [terms, setTerms] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const canRevise =
    application?.status === 'REJECTED' || application?.status === 'MORE_INFORMATION_REQUIRED';

  const categories = fields.productCategories
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const complete = [
    fields.name.trim().length >= 2 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.businessEmail.trim()) &&
      /^\+[1-9]\d{7,14}$/.test(fields.phone.trim()),
    [fields.ownerFullName, fields.businessAddress, fields.location].every(
      (value) => value.trim().length >= 2,
    ) &&
      (fields.businessType !== 'REGISTERED_COMPANY' ||
        Boolean(fields.businessRegistrationDetails.trim())),
    categories.length > 0 &&
      categories.length <= 20 &&
      new Set(categories).size === categories.length &&
      fields.description.trim().length >= 10 &&
      fields.capabilities.length > 0,
  ];

  useEffect(() => {
    if (step !== 3 || terms || (application && !canRevise)) return;
    let active = true;
    void api.auth.registrationTerms().then(
      (result) => {
        if (active) setTerms(result.vendor ?? '');
      },
      (reason: unknown) => {
        if (active) setError(getErrorMessage(reason));
      },
    );
    return () => {
      active = false;
    };
  }, [step, terms, application, canRevise]);

  async function save(nextStep: number, submit = false) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const saved = await api.backend.organizations.saveVendorApplication({
        details: fields,
        step: nextStep,
        version,
      });
      setVersion(saved.version);
      setStep(nextStep);
      if (!submit) {
        setMessage('Draft saved. You can sign out and resume later.');
        return;
      }
      const input: ApplicationDto = {
        ...fields,
        productCategories: categories,
        businessRegistrationDetails: fields.businessRegistrationDetails.trim() || undefined,
        acceptedTerms: true,
        termsVersion: terms,
        draftVersion: saved.version,
      };
      if (application) {
        await api.backend.organizations.resubmitApplication(application.id, {
          ...input,
          expectedVersion: application.version,
        });
      } else {
        await api.backend.organizations.apply(input);
      }
      setApplication((previous) =>
        previous ? { ...previous, status: 'PENDING', reviewReason: null } : null,
      );
      setMessage('Application submitted for review.');
      setSubmitted(true);
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  if (submitted || (application && !canRevise)) {
    const status = application?.status ?? 'PENDING';
    return (
      <div className="rounded-xl border p-6" role="status">
        <h2 className="text-xl font-semibold">
          {status === 'VERIFIED'
            ? 'Application approved'
            : status === 'SUSPENDED'
              ? 'Account suspended'
              : 'Application under review'}
        </h2>
        {application?.reviewReason && <p>{application.reviewReason}</p>}
        {status === 'PENDING' && <p>Return here to check your application status.</p>}
        {status === 'VERIFIED' && (
          <Link href="/dashboard" className="text-primary underline">
            Open your dashboard
          </Link>
        )}
      </div>
    );
  }

  function field(name: TextField, label: string, type = 'text') {
    return (
      <div className="space-y-1">
        <Label htmlFor={name}>{label}</Label>
        <Input
          id={name}
          type={type}
          value={fields[name]}
          maxLength={name === 'productCategories' ? 2100 : 500}
          onChange={(event) => setFields({ ...fields, [name]: event.target.value })}
        />
      </div>
    );
  }

  return (
    <>
      {canRevise && <p role="status">Changes requested. {application?.reviewReason}</p>}
      <p>
        Step {step + 1} of {steps.length} · {complete.filter(Boolean).length} of 3 sections complete
      </p>
      <nav aria-label="Application progress" className="flex flex-wrap gap-2">
        {steps.map((label, index) => (
          <Button
            key={label}
            variant={index === step ? 'default' : 'outline'}
            aria-current={index === step ? 'step' : undefined}
            disabled={busy}
            onClick={() => void save(index)}
          >
            {label}
            {complete[index] ? ' ✓' : ''}
          </Button>
        ))}
      </nav>
      <form
        className="space-y-4 rounded-xl border p-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && step === 3 && terms && accepted && complete.every(Boolean))
            void save(step, true);
        }}
      >
        <h2 className="text-xl font-semibold">{steps[step]}</h2>
        {step === 0 && (
          <>
            {field('name', 'Shop name')}
            {field('businessEmail', 'Business email', 'email')}
            {field('phone', 'Business phone with country code', 'tel')}
          </>
        )}
        {step === 1 && (
          <>
            {field('ownerFullName', 'Owner or representative name')}
            {field('businessAddress', 'Business address')}
            {field('location', 'City and state')}
            <div className="space-y-1">
              <Label htmlFor="business-type">Business type</Label>
              <select
                id="business-type"
                className="bg-background block rounded-md border p-2"
                value={fields.businessType}
                onChange={(event) =>
                  setFields({ ...fields, businessType: event.target.value as BusinessType })
                }
              >
                {businessTypes.map((type) => (
                  <option key={type} value={type}>
                    {type.replaceAll('_', ' ').toLowerCase()}
                  </option>
                ))}
              </select>
            </div>
            {field('businessRegistrationDetails', 'Business registration details')}
          </>
        )}
        {step === 2 && (
          <>
            {field('productCategories', 'Product categories (comma separated)')}
            <div className="space-y-1">
              <Label htmlFor="description">Describe your business</Label>
              <Textarea
                id="description"
                value={fields.description}
                maxLength={2000}
                onChange={(event) => setFields({ ...fields, description: event.target.value })}
              />
            </div>
            <fieldset>
              <legend>What will you offer?</legend>
              <div className="flex flex-wrap gap-4">
                {capabilities.map((item) => (
                  <label key={item} className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={fields.capabilities.includes(item)}
                      onChange={(event) =>
                        setFields({
                          ...fields,
                          capabilities: event.target.checked
                            ? [...fields.capabilities, item]
                            : fields.capabilities.filter((value) => value !== item),
                        })
                      }
                    />
                    {item.toLowerCase()}
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}
        {step === 3 && (
          <>
            <dl className="space-y-2">
              <div>
                <dt className="font-medium">Shop</dt>
                <dd>
                  {[fields.name, fields.businessEmail, fields.phone].filter(Boolean).join(' · ')}
                </dd>
              </div>
              <div>
                <dt className="font-medium">Business</dt>
                <dd>
                  {[
                    fields.ownerFullName,
                    fields.businessAddress,
                    fields.location,
                    fields.businessRegistrationDetails,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </dd>
              </div>
              <div>
                <dt className="font-medium">Catalog</dt>
                <dd>
                  {categories.join(', ')} · {fields.capabilities.join(', ')}
                </dd>
                <dd>{fields.description}</dd>
              </div>
            </dl>
            {!complete.every(Boolean) && (
              <p>Complete the shop, business, and catalog sections before submitting.</p>
            )}
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={accepted}
                disabled={!terms}
                onChange={(event) => setAccepted(event.target.checked)}
              />
              <span>I accept the vendor terms and privacy policy{terms ? ` (${terms})` : ''}.</span>
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <div className="flex flex-wrap gap-2">
          {step > 0 && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void save(step - 1)}
            >
              Back
            </Button>
          )}
          <Button type="button" variant="outline" disabled={busy} onClick={() => void save(step)}>
            Save draft
          </Button>
          {step < 3 ? (
            <Button
              type="button"
              disabled={busy || !complete[step]}
              onClick={() => void save(step + 1)}
            >
              Save and continue
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={busy || !terms || !accepted || !complete.every(Boolean)}
            >
              Submit for review
            </Button>
          )}
        </div>
      </form>
    </>
  );
}
