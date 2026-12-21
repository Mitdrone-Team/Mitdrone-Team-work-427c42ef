'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { api, applyApiError } from '@mitdrone/sdk';
import {
  resetPasswordSchema,
  verifyEmailSchema,
  type ResetPasswordRequest,
  type VerifyEmailRequest,
} from '@mitdrone/types';
import { Button, Form, toast } from '@mitdrone/ui';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { RootError, TextField } from '@/components/forms/fields';

const verificationFormSchema = verifyEmailSchema.extend({
  email: z.string().email('Enter a valid email address'),
});
type VerificationFormInput = z.input<typeof verificationFormSchema>;

const passwordResetFormSchema = resetPasswordSchema
  .extend({ confirmPassword: z.string() })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });
type PasswordResetFormInput = z.input<typeof passwordResetFormSchema>;

export function VerifyEmailForm({ next }: { next?: string }) {
  const [verified, setVerified] = useState(false);
  const [resending, setResending] = useState(false);
  const [codeDigits, setCodeDigits] = useState<string[]>(Array(6).fill(''));
  const form = useForm<VerificationFormInput>({
    resolver: zodResolver(verificationFormSchema),
    defaultValues: { email: '', code: '' },
  });

  if (verified) {
    return (
      <div className="space-y-4 text-center" role="status">
        <h1 className="text-2xl font-semibold tracking-tight">Email verified</h1>
        <p className="text-muted-foreground text-sm">
          Your email is verified. Sign in to continue.
        </p>
        <Button asChild className="w-full">
          {next === '/seller/application' || next === '/sell/apply' ? (
            <a href="/seller/login?next=%2Fapplication">Continue to Seller Hub</a>
          ) : (
            <Link href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}>
              Continue to sign in
            </Link>
          )}
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Verify your email</h1>
        <p className="text-muted-foreground text-sm">
          Enter the 6-digit code from your email to verify your account.
        </p>
      </div>
      <Form {...form}>
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async (values) => {
            try {
              const request: VerifyEmailRequest = {
                email: values.email,
                code: values.code,
              };
              await api.auth.verifyEmail(request);
              setVerified(true);
            } catch (error) {
              applyApiError(form, error);
            }
          })}
        >
          <RootError message={form.formState.errors.root?.message} />
          <TextField control={form.control} name="email" label="Email" type="email" />
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none">Verification code</label>
            <div className="flex justify-center gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <input
                  key={i}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={codeDigits[i] ?? ''}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 1);
                    const next = [...codeDigits];
                    next[i] = v;
                    setCodeDigits(next);
                    form.setValue('code', next.join(''), { shouldValidate: true });
                    if (v && i < 5) {
                      const el = document.getElementById(`code-${i + 1}`);
                      el?.focus();
                    }
                  }}
                  id={`code-${i}`}
                  className="border-input bg-background h-12 w-10 rounded-md border text-center text-lg font-semibold"
                />
              ))}
            </div>
            {form.formState.errors.code?.message ? (
              <p className="text-destructive text-center text-sm">
                {form.formState.errors.code.message}
              </p>
            ) : null}
          </div>
          <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
            Verify email
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            loading={resending}
            onClick={async () => {
              const email = form.getValues('email');
              const valid = z.string().email().safeParse(email).success;
              if (!valid) {
                form.setError('email', { message: 'Enter your email address to resend the link' });
                return;
              }
              setResending(true);
              try {
                await api.auth.resendVerification({ email });
                toast.success('If the account can be verified, a new email will be sent.');
              } catch (error) {
                applyApiError(form, error);
              } finally {
                setResending(false);
              }
            }}
          >
            Resend verification email
          </Button>
        </form>
      </Form>
    </>
  );
}

export function ResetPasswordForm() {
  const [reset, setReset] = useState(false);
  const form = useForm<PasswordResetFormInput>({
    resolver: zodResolver(passwordResetFormSchema),
    defaultValues: { token: '', password: '', confirmPassword: '' },
  });

  if (reset) {
    return (
      <div className="space-y-4 text-center" role="status">
        <h1 className="text-2xl font-semibold tracking-tight">Password updated</h1>
        <p className="text-muted-foreground text-sm">You can now sign in with your new password.</p>
        <Button asChild className="w-full">
          <Link href="/login">Continue to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
        <p className="text-muted-foreground text-sm">
          Enter the reset token from your email and a password of at least 8 characters.
        </p>
      </div>
      <Form {...form}>
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async (values) => {
            try {
              const request: ResetPasswordRequest = {
                token: values.token,
                password: values.password,
              };
              await api.auth.resetPassword(request);
              setReset(true);
            } catch (error) {
              applyApiError(form, error);
            }
          })}
        >
          <RootError message={form.formState.errors.root?.message} />
          <TextField control={form.control} name="token" label="Password reset token" />
          <TextField
            control={form.control}
            name="password"
            label="New password"
            type="password"
            autoComplete="new-password"
          />
          <TextField
            control={form.control}
            name="confirmPassword"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
          />
          <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
            Reset password
          </Button>
        </form>
      </Form>
    </>
  );
}
