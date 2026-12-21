'use client';

import {
  api,
  getErrorMessage,
  useBackendOrgApplyAsServiceProvider,
  useBackendOrgResubmitServiceProviderApplication,
} from '@mitdrone/sdk';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from '@mitdrone/ui';
import { useEffect, useState } from 'react';

import type { ProviderType } from '@mitdrone/types';

const PROVIDER_TYPES: ProviderType[] = ['INDIVIDUAL', 'COMPANY'];

function useTerms(kind: 'vendor' | 'serviceProvider') {
  const [version, setVersion] = useState('');
  useEffect(() => {
    let active = true;
    api.auth
      .registrationTerms()
      .then((terms) => {
        if (active) setVersion(terms[kind] ?? '');
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [kind]);
  return version;
}

export function ServiceProviderApplicationForm({ resubmitOrgId }: { resubmitOrgId?: string }) {
  const termsVersion = useTerms('serviceProvider');
  const create = useBackendOrgApplyAsServiceProvider();
  const resubmit = useBackendOrgResubmitServiceProviderApplication(resubmitOrgId ?? '');

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [name, setName] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [serviceCoverage, setServiceCoverage] = useState('');
  const [providerType, setProviderType] = useState<ProviderType>('COMPANY');
  const [serviceCategories, setServiceCategories] = useState('');
  const [experience, setExperience] = useState('');
  const [equipmentAndCapabilities, setEquipmentAndCapabilities] = useState('');
  const [certificationsOrLicences, setCertificationsOrLicences] = useState('');
  const [portfolio, setPortfolio] = useState('');
  const [expectedVersion, setExpectedVersion] = useState('1');

  const pending = create.isPending || resubmit.isPending;

  const submit = async () => {
    const base = {
      acceptedTerms: true as const,
      termsVersion,
      name,
      businessEmail,
      phone,
      location,
      serviceCoverage,
      providerType,
      serviceCategories: serviceCategories
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      experience,
      equipmentAndCapabilities,
      certificationsOrLicences: certificationsOrLicences.trim() || undefined,
      portfolio,
    };
    try {
      if (resubmitOrgId) {
        await resubmit.mutateAsync({ ...base, expectedVersion: Number(expectedVersion) || 1 });
        toast.success('Application resubmitted');
      } else {
        await create.mutateAsync(base);
        toast.success('Application submitted');
      }
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {resubmitOrgId ? 'Resubmit service provider application' : 'Apply as a service provider'}
        </CardTitle>
        <CardDescription>Offer drone services to buyers on Mitdrone.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" value={name} onChange={setName} />
          <Field
            label="Business email"
            value={businessEmail}
            onChange={setBusinessEmail}
            type="email"
          />
          <Field label="Phone" value={phone} onChange={setPhone} />
          <Field label="Location" value={location} onChange={setLocation} />
          <Field label="Service coverage" value={serviceCoverage} onChange={setServiceCoverage} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="provider-type">Provider type</Label>
          <Select value={providerType} onValueChange={(v) => setProviderType(v as ProviderType)}>
            <SelectTrigger id="provider-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PROVIDER_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Field
          label="Service categories (comma separated)"
          value={serviceCategories}
          onChange={setServiceCategories}
        />
        <div className="space-y-1.5">
          <Label htmlFor="exp">Experience</Label>
          <Textarea id="exp" value={experience} onChange={(e) => setExperience(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="equip">Equipment and capabilities</Label>
          <Textarea
            id="equip"
            value={equipmentAndCapabilities}
            onChange={(e) => setEquipmentAndCapabilities(e.target.value)}
          />
        </div>
        <Field
          label="Certifications or licences"
          value={certificationsOrLicences}
          onChange={setCertificationsOrLicences}
        />
        <Field label="Portfolio" value={portfolio} onChange={setPortfolio} />
        {resubmitOrgId ? (
          <Field label="Expected version" value={expectedVersion} onChange={setExpectedVersion} />
        ) : null}
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-1"
          />
          <span>
            I accept the current Mitdrone terms of service and privacy policy.
            {termsVersion ? (
              <span className="text-muted-foreground"> (terms version: {termsVersion})</span>
            ) : null}
          </span>
        </label>
        <Button
          loading={pending}
          disabled={!termsVersion || !acceptedTerms || !name || !businessEmail}
          onClick={() => void submit()}
        >
          {resubmitOrgId ? 'Resubmit application' : 'Submit application'}
        </Button>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  const id = label.toLowerCase().replace(/[^a-z]+/g, '-');
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
