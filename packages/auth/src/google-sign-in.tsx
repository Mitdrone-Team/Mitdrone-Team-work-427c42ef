'use client';

import { api, getErrorMessage } from '@mitdrone/sdk';
import { Button } from '@mitdrone/ui';
import { useEffect, useState } from 'react';

const GOOGLE_LOGO = 'https://developers.google.com/identity/images/g-logo.png';

type Registration = { phone: string; acceptedTerms: boolean; termsVersion: string };

export function GoogleSignIn({
  seller = false,
  registration,
  alwaysVisible = false,
  iconOnly = false,
}: {
  seller?: boolean;
  registration?: Registration;
  /** Keep the Google button available even when the API availability probe says false. */
  alwaysVisible?: boolean;
  /** Render a circular, icon-only button for provider picker rows. */
  iconOnly?: boolean;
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

  if (!enabled && !error && !alwaysVisible) return null;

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
    <div className={iconOnly ? 'contents' : 'mt-3 space-y-2'}>
      {(enabled || alwaysVisible) && (
        <Button
          type="button"
          variant={iconOnly ? 'ghost' : 'outline'}
          aria-label={registration ? 'Sign up with Google' : 'Sign in with Google'}
          title={registration ? 'Sign up with Google' : 'Sign in with Google'}
          className={
            iconOnly
              ? 'bg-muted/60 hover:bg-muted size-14 shrink-0 rounded-full border-0 p-0 text-[#1f1f1f] shadow-none [&_svg]:size-5'
              : 'w-full border-[#747775] bg-white text-[#1f1f1f] hover:bg-[#f8f9fa] [&_svg]:size-5'
          }
          loading={busy}
          onClick={() => void start()}
        >
          {!busy && (
            <img
              src={GOOGLE_LOGO}
              alt=""
              aria-hidden="true"
              width={iconOnly ? 28 : 20}
              height={iconOnly ? 28 : 20}
              className="rounded-full object-contain"
            />
          )}
          {iconOnly ? (
            <span className="sr-only">
              {registration ? 'Sign up with Google' : 'Sign in with Google'}
            </span>
          ) : registration ? (
            'Sign up with Google'
          ) : (
            'Sign in with Google'
          )}
        </Button>
      )}
      {error && (
        <p
          role="alert"
          className={`text-destructive text-sm ${iconOnly ? 'basis-full text-center' : ''}`}
        >
          {error}
        </p>
      )}
    </div>
  );
}
