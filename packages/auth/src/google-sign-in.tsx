'use client';

import { api, getErrorMessage } from '@mitdrone/sdk';
import { Button } from '@mitdrone/ui';
import { useEffect, useState } from 'react';

const GOOGLE_SVG = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-5.02 3.28-8.09"
    />
    <path
      fill="#DB4437"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.63H2.18v2.84C3.99 20.53 7.7 23 12 23"
    />
    <path
      fill="#F4B400"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H12v1.64c-.87.37-1.58.93-2.14 1.64z"
    />
    <path
      fill="#0F9D58"
      d="M12 5.38c1.62 0 3.06.86 3.86 2.16l2.63-2.63c-1.14-1.83-2.95-3-5.09-3-2.3 0-4.27 1.48-5.09 3.43z"
    />
  </svg>
);

type Registration = { phone: string; acceptedTerms: boolean; termsVersion: string };

export function GoogleSignIn({
  seller = false,
  registration,
}: {
  seller?: boolean;
  registration?: Registration;
}) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (new URLSearchParams(window.location.search).get('google') === 'failed') {
      setError('Google sign-in could not be completed. Try again or sign in with your password.');
    }
    void api.auth
      .googleAvailability()
      .then(({ enabled }) => {
        if (active) setEnabled(enabled);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!enabled && !error) return null;

  async function start() {
    setError('');
    if (
      registration &&
      (!registration.acceptedTerms ||
        !registration.termsVersion ||
        !/^\+[1-9][0-9]{6,14}$/.test(registration.phone))
    ) {
      setError('Enter a valid phone number and accept the current terms to continue with Google.');
      return;
    }
    setBusy(true);
    try {
      const next = new URLSearchParams(window.location.search).get('next') ?? undefined;
      const { url } = await api.auth.startGoogle({
        intent: registration ? 'register' : 'login',
        seller,
        next,
        ...registration,
      });
      window.location.assign(url);
    } catch (reason) {
      setError(getErrorMessage(reason));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {enabled && (
        <Button
          type="button"
          variant="outline"
          className="w-full [&_svg]:size-5"
          loading={busy}
          onClick={() => void start()}
        >
          {GOOGLE_SVG}
          {registration ? 'Sign up with Google' : 'Sign in with Google'}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
