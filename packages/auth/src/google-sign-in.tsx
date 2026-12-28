'use client';

import { api, getErrorMessage } from '@mitdrone/sdk';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
} from '@mitdrone/ui';
import { useEffect, useState } from 'react';

const GOOGLE_LOGO = 'https://developers.google.com/identity/images/g-logo.png';

type Registration = { phone: string; acceptedTerms: boolean; termsVersion: string };

function internationalPhone(value: string) {
  const digits = value.replace(/[\s()-]/g, '');
  return /^0\d{10}$/.test(digits) ? '+234' + digits.slice(1) : digits;
}

const validPhone = /^\+[1-9][0-9]{6,14}$/;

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
    const phone = details && internationalPhone(details.phone);
    if (
      details &&
      (!details.acceptedTerms || !details.termsVersion || !phone || !validPhone.test(phone))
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
        ...(details && phone ? { ...details, phone } : {}),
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
      {error && (
        <p
          role="alert"
          className={`text-destructive text-sm ${iconOnly ? 'basis-full text-center' : ''}`}
        >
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
                Google provides your name and email. Add your phone number and accept the terms to
                continue.
              </DialogDescription>
            </DialogHeader>
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void start(draft);
              }}
            >
              <label className="block space-y-2 text-sm font-medium">
                <span>Phone number</span>
                <Input
                  type="tel"
                  autoComplete="tel"
                  placeholder="+234 801 234 5678"
                  value={draft.phone}
                  required
                  disabled={busy}
                  onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
                />
              </label>
              <p className="text-muted-foreground text-xs">
                Enter a Nigerian mobile number or include your international calling code.
              </p>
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
                  !validPhone.test(internationalPhone(draft.phone)) ||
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
