'use client';

import { api, getErrorMessage } from '@mitdrone/sdk';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@mitdrone/ui';
import { useEffect, useState } from 'react';

const GOOGLE_SVG = (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65Z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59A14.4 14.4 0 0 1 9.77 24c0-1.6.28-3.15.76-4.59l-7.98-6.19A23.97 23.97 0 0 0 0 24c0 3.88.93 7.54 2.56 10.78Z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
    />
  </svg>
);

type Registration = { acceptedTerms: boolean; termsVersion: string };

export function GoogleSignIn({
  seller = false,
  registration,
}: {
  seller?: boolean;
  registration?: Registration;
}) {
  const [enabled, setEnabled] = useState(false);
  const [draft, setDraft] = useState<Registration>();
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

  async function start(details?: Registration) {
    setError('');
    if (
      details &&
      (!details.acceptedTerms ||
        !details.termsVersion ||
        details.termsVersion !== registration?.termsVersion)
    ) {
      setDraft(details);
      return;
    }
    setBusy(true);
    try {
      const next = new URLSearchParams(window.location.search).get('next') ?? undefined;
      const { url } = await api.auth.startGoogle({
        intent: details ? 'register' : 'login',
        seller,
        next,
        ...(details && {
          acceptedTerms: details.acceptedTerms,
          termsVersion: details.termsVersion,
        }),
      });
      window.location.assign(url);
    } catch (reason) {
      setError(getErrorMessage(reason));
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      {enabled && (
        <Button
          type="button"
          variant="outline"
          className="w-full [&_svg]:size-5"
          loading={busy}
          onClick={() => void start(registration)}
        >
          {!busy && GOOGLE_SVG}
          {registration ? 'Sign up with Google' : 'Sign in with Google'}
        </Button>
      )}
      {enabled && registration && (
        <div className="text-muted-foreground flex items-center gap-3 py-2 text-xs">
          <span className="bg-border h-px flex-1" />
          or sign up with email
          <span className="bg-border h-px flex-1" />
        </div>
      )}
      {registration && draft && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !busy) {
              setDraft(undefined);
              setError('');
            }
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Sign up with Google</DialogTitle>
              <DialogDescription>
                Google provides your name and email.{' '}
                {seller
                  ? 'We’ll ask for your business phone during seller onboarding.'
                  : 'We’ll ask for a delivery phone number at checkout.'}
              </DialogDescription>
            </DialogHeader>
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void start(draft);
              }}
            >
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="accent-primary mt-1"
                  required
                  disabled={busy || !registration.termsVersion}
                  checked={draft.acceptedTerms && draft.termsVersion === registration.termsVersion}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      acceptedTerms: event.target.checked,
                      termsVersion: registration.termsVersion,
                    })
                  }
                />
                I accept the current Mitdrone terms of service and privacy policy.
              </label>
              {!registration.termsVersion && (
                <p role="alert">Terms are unavailable. Please reload the page.</p>
              )}
              {error && (
                <p role="alert" className="text-destructive text-sm">
                  {error}
                </p>
              )}
              <Button
                type="submit"
                className="w-full"
                loading={busy}
                disabled={
                  !draft.acceptedTerms ||
                  !registration.termsVersion ||
                  registration.termsVersion !== draft.termsVersion
                }
              >
                Continue with Google
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}
      {!draft && error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
