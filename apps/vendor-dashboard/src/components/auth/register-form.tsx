'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { GoogleSignIn } from '@mitdrone/auth';
import { api, getErrorMessage, applyApiError } from '@mitdrone/sdk';
import { registerSchema, type RegisterRequest, type RegistrationTerms } from '@mitdrone/types';
import { Button, Form, RootError, TextField, toast } from '@mitdrone/ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';

import type { z } from 'zod';

type Input = z.input<typeof registerSchema>;

type Step = 'account' | 'terms' | 'done';

const STEP_TITLES: Record<Step, string> = {
  account: 'Account details',
  terms: 'Terms',
  done: 'Create account',
};

export function RegisterForm() {
  const [terms, setTerms] = useState<RegistrationTerms>();
  const [termsError, setTermsError] = useState<string>();
  const [waitingForVerification, setWaitingForVerification] = useState(false);
  const [resending, setResending] = useState(false);
  const [step, setStep] = useState<Step>('account');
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
        form.setValue('termsVersion', result.vendor ?? '');
      })
      .catch((error: unknown) => {
        if (active) setTermsError(getErrorMessage(error, 'Could not load the current terms.'));
      });
    return () => {
      active = false;
    };
  }, [form]);

  const isAccountStep = step === 'account';
  const isTermsStep = step === 'terms';
  const email = form.getValues('email');

  if (waitingForVerification) {
    return (
      <div className="space-y-4" role="status">
        <h1 className="text-2xl font-semibold tracking-tight">Verify your email</h1>
        <p className="text-muted-foreground text-sm">
          Check {email} for the verification email. Email verification is separate from vendor
          application approval.
        </p>
        <Button
          type="button"
          variant="outline"
          loading={resending}
          onClick={async () => {
            setResending(true);
            try {
              await api.auth.resendVerification({ email });
              toast.success('If the account can be verified, a new email will be sent.');
            } catch (error) {
              toast.error(getErrorMessage(error));
            } finally {
              setResending(false);
            }
          }}
        >
          Resend verification email
        </Button>
        <Button asChild>
          <a href="/verify-email?next=%2Fseller%2Fapplication">Enter verification code</a>
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Create seller account</h1>
        <p className="text-muted-foreground text-sm">
          Set up your vendor account and verify your email before applying to sell.
        </p>
      </div>

      <div className="bg-muted/50 mb-6 mt-4 rounded-lg border p-4">
        <div className="mb-1 flex items-center gap-2">
          <div className="bg-primary h-[2px] flex-1 rounded-full" />
          <span className="text-primary/70 text-[10px] font-semibold tracking-wider">
            {step === 'account' ? '1 of 2' : step === 'terms' ? '2 of 2' : 'Complete'}
          </span>
          <div className="bg-primary h-[2px] flex-1 rounded-full" />
        </div>
        <div className="flex w-full justify-between">
          {[STEP_TITLES.account, STEP_TITLES.terms].map((label, index) => (
            <div
              key={label}
              className={`text-center text-[10px] font-medium tracking-wider ${
                index < ['account', 'terms'].indexOf(step)
                  ? 'text-primary'
                  : index === ['account', 'terms'].indexOf(step)
                    ? 'text-primary font-semibold'
                    : 'text-muted-foreground'
              }`}
            >
              {label}
            </div>
          ))}
        </div>
      </div>

      <Form {...form}>
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async (values) => {
            try {
              await api.auth.register({ ...values, profile: 'vendor' });
              setWaitingForVerification(true);
            } catch (e) {
              applyApiError(form, e);
            }
          })}
        >
          <RootError message={form.formState.errors.root?.message} />

          {isAccountStep && (
            <>
              <TextField
                control={form.control}
                name="fullName"
                label="Full name"
                autoComplete="name"
              />
              <TextField
                control={form.control}
                name="email"
                label="Work email"
                type="email"
                autoComplete="email"
              />
              <TextField
                control={form.control}
                name="phone"
                label="Phone"
                type="tel"
                autoComplete="tel"
                placeholder="+2348012345678"
              />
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
              <div className="flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  className="pointer-events-none opacity-50"
                  disabled
                >
                  Back
                </Button>
                <Button type="button" onClick={() => setStep('terms')}>
                  Continue
                </Button>
              </div>
            </>
          )}

          {isTermsStep && (
            <>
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
              <div className="flex items-center justify-between">
                <Button type="button" variant="outline" onClick={() => setStep('account')}>
                  Back
                </Button>
                <Button
                  type="submit"
                  className="w-auto"
                  loading={form.formState.isSubmitting}
                  disabled={
                    !form.watch('termsVersion') ||
                    Boolean(termsError) ||
                    !form.watch('acceptedTerms')
                  }
                >
                  Create account
                </Button>
              </div>
            </>
          )}
        </form>
      </Form>
      {step !== 'account' && (
        <GoogleSignIn
          seller
          registration={{
            phone: form.watch('phone'),
            acceptedTerms: form.watch('acceptedTerms'),
            termsVersion: form.watch('termsVersion'),
          }}
        />
      )}

      <p className="text-muted-foreground text-center text-sm">
        Already selling?{' '}
        <Link href="/login" className="text-primary font-medium hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
