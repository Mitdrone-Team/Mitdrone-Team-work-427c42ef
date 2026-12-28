'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { api, getErrorMessage, applyApiError } from '@mitdrone/sdk';
import { registerSchema, type RegisterRequest, type RegistrationTerms } from '@mitdrone/types';
import { Button, Form } from '@mitdrone/ui';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';

import type { z } from 'zod';

import { RegisterVerification } from '@/components/auth/register-verification';
import { SocialSignIn } from '@/components/auth/social-sign-in';
import { RootError, TextField } from '@/components/forms/fields';

type Input = z.input<typeof registerSchema>;

export function RegisterForm() {
  const params = useSearchParams();
  const next = params.get('next');
  const [terms, setTerms] = useState<RegistrationTerms | null>(null);
  const [termsError, setTermsError] = useState<string>();
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const [pendingAccount, setPendingAccount] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [countryCode, setCountryCode] = useState('+234');
  const [phoneLocal, setPhoneLocal] = useState('');
  const profile = 'buyer';
  const form = useForm<Input, unknown, RegisterRequest>({
    resolver: zodResolver(registerSchema) as unknown as Resolver<Input, unknown, RegisterRequest>,
    defaultValues: {
      email: '',
      acceptedTerms: false,
      termsVersion: '',
      fullName: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  useEffect(() => {
    let active = true;
    void api.auth
      .registrationTerms()
      .then((result) => {
        if (!active) return;
        setTerms(result);
        setTermsError(undefined);
        form.setValue('termsVersion', result.buyer ?? '');
        if (!result.buyer)
          setTermsError('Registration terms are unavailable for this account type.');
      })
      .catch((error: unknown) => {
        if (active) setTermsError(getErrorMessage(error, 'Could not load the current terms.'));
      });
    return () => {
      active = false;
    };
  }, [form]);

  if (awaitingVerification && pendingAccount) {
    return (
      <RegisterVerification
        email={pendingAccount.email}
        password={pendingAccount.password}
        next={next}
      />
    );
  }

  return (
    <>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Create an account</h1>
      </div>
      <GoogleSignIn
        registration={{
          acceptedTerms: form.watch('acceptedTerms'),
          termsVersion: form.watch('termsVersion'),
        }}
      />
      <Form {...form}>
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async (values) => {
            try {
              await api.auth.register({ ...values, profile });
              setPendingAccount({ email: values.email, password: values.password });
              setAwaitingVerification(true);
            } catch (error) {
              applyApiError(form, error);
            }
          })}
        >
          <RootError message={form.formState.errors.root?.message} />
          <TextField control={form.control} name="fullName" label="Full name" autoComplete="name" />
          <TextField
            control={form.control}
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
          />
          <div className="space-y-2">
            <label htmlFor="registration-phone" className="text-sm font-medium leading-none">
              Phone
            </label>
            <div className="flex gap-2">
              <select
                aria-label="Country calling code"
                value={countryCode}
                onChange={(e) => {
                  setCountryCode(e.target.value);
                  form.setValue('phone', `${e.target.value}${phoneLocal}`, {
                    shouldValidate: true,
                  });
                }}
                className="border-input bg-background h-10 rounded-md border px-2 text-base"
              >
                <option value="+234">🇳🇬 +234</option>
                <option value="+1">🇺🇸 +1</option>
                <option value="+44">🇬🇧 +44</option>
                <option value="+233">🇬🇭 +233</option>
                <option value="+254">🇰🇪 +254</option>
              </select>
              <input
                id="registration-phone"
                type="tel"
                inputMode="numeric"
                placeholder="8012345678"
                value={phoneLocal}
                onChange={(e) => {
                  const v = e.target.value.replace(/^0+/, '');
                  setPhoneLocal(v);
                  form.setValue('phone', `${countryCode}${v}`, { shouldValidate: true });
                }}
                className="border-input bg-background h-10 flex-1 rounded-md border px-3 text-sm"
              />
            </div>
            {form.formState.errors.phone?.message ? (
              <p className="text-destructive text-sm">{form.formState.errors.phone.message}</p>
            ) : null}
          </div>
          <TextField
            control={form.control}
            name="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            description="At least 8 characters."
          />
          <TextField
            control={form.control}
            name="confirmPassword"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
          />
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="accent-primary mt-1 size-4"
              checked={form.watch('acceptedTerms')}
              onChange={(event) =>
                form.setValue('acceptedTerms', event.currentTarget.checked, {
                  shouldValidate: true,
                })
              }
            />
            <span>
              I accept the current Mitdrone terms of service and privacy policy.
              {terms ? (
                <span className="text-muted-foreground block text-xs">
                  Terms version: {form.watch('termsVersion')}
                </span>
              ) : null}
              {form.formState.errors.acceptedTerms?.message ? (
                <span className="text-destructive block text-xs">
                  {form.formState.errors.acceptedTerms.message}
                </span>
              ) : null}
            </span>
          </label>
          {termsError ? <RootError message={termsError} /> : null}
          <Button
            type="submit"
            className="w-full"
            loading={form.formState.isSubmitting}
            disabled={!form.watch('termsVersion') || Boolean(termsError)}
          >
            Create account
          </Button>
        </form>
      </Form>
      <SocialSignIn
        registration={{
          phone: form.watch('phone'),
          acceptedTerms: form.watch('acceptedTerms'),
          termsVersion: form.watch('termsVersion'),
        }}
      />
      <p className="text-muted-foreground text-center text-sm">
        Already have an account?{' '}
        {profile === 'buyer' ? (
          <Link
            href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}
            className="text-primary font-medium hover:underline"
          >
            Sign in
          </Link>
        ) : (
          <a href="/seller/login" className="text-primary font-medium hover:underline">
            Sign in
          </a>
        )}
      </p>
    </>
  );
}
