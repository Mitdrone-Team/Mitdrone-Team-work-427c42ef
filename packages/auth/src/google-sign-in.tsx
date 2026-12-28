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

const GOOGLE_LOGO = 'https://developers.google.com/identity/images/g-logo.png';

type Registration = { acceptedTerms: boolean; termsVersion: string };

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

  if (!enabled && !error && !alwaysVisible) return null;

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
          onClick={() => void start(registration)}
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
