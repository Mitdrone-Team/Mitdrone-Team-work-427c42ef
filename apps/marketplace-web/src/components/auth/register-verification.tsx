'use client';

import { useAuth } from '@mitdrone/auth';
import { api, getErrorMessage } from '@mitdrone/sdk';
import { Button, toast } from '@mitdrone/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { VerificationCodeInput } from '@/components/auth/verification-code-input';
import { RootError } from '@/components/forms/fields';
import { resolvePostAuthPath } from '@/lib/post-auth';
import { useCartCount } from '@/stores/cart';

interface RegisterVerificationProps {
  email: string;
  password: string;
  next: string | null;
}

export function RegisterVerification({ email, password, next }: RegisterVerificationProps) {
  const { login } = useAuth();
  const router = useRouter();
  const cartCount = useCartCount();
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'code' | 'signin'>('code');
  const [error, setError] = useState<string>();
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const landing = resolvePostAuthPath(next, cartCount);
  const signInHref = `/login?next=${encodeURIComponent(landing)}`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^[0-9]{6}$/.test(code)) {
      setError('Enter the 6-digit code from your email');
      return;
    }
    setVerifying(true);
    setError(undefined);
    let verified = false;
    try {
      await api.auth.verifyEmail({ email, code });
      verified = true;
      await login({ email, password });
      router.replace(landing);
      router.refresh();
    } catch (submitError) {
      if (verified) {
        setError(
          'Email verified. We could not sign you in automatically. Please sign in to continue.',
        );
        setStage('signin');
      } else {
        setError(getErrorMessage(submitError));
      }
      setVerifying(false);
    }
  }

  async function handleResend() {
    setResending(true);
    setError(undefined);
    try {
      await api.auth.resendVerification({ email });
      toast.success('If the account can be verified, a new email will be sent.');
    } catch (resendError) {
      setError(getErrorMessage(resendError));
    } finally {
      setResending(false);
    }
  }

  if (stage === 'signin') {
    return (
      <div className="space-y-4 text-center" role="status">
        <h1 className="text-2xl font-semibold tracking-tight">Email verified</h1>
        <p className="text-muted-foreground text-sm">
          Your email is verified. Sign in to continue.
        </p>
        <Button asChild className="w-full">
          <Link href={signInHref}>Sign in to continue</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Verify your email</h1>
        <p className="text-muted-foreground text-sm">
          Enter the 6-digit code we sent to{' '}
          <span className="text-foreground font-medium">{email}</span>.
        </p>
      </div>
      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        <RootError message={error} />
        <VerificationCodeInput value={code} onChange={setCode} disabled={verifying} />
        <Button type="submit" className="w-full" loading={verifying}>
          Verify email
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          loading={resending}
          onClick={handleResend}
        >
          Resend verification email
        </Button>
      </form>
      <p className="text-center text-sm">
        <Link href={signInHref} className="text-primary font-medium hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
