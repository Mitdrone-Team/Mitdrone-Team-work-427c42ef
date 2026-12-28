'use client';

/* eslint-disable @next/next/no-img-element -- Provider logo URLs are served by their official brand hosts. */

import { GoogleSignIn } from '@mitdrone/auth';
import { Button } from '@mitdrone/ui';
import { useState } from 'react';

type Registration = { phone: string; acceptedTerms: boolean; termsVersion: string };

const FACEBOOK_LOGO = 'https://www.facebook.com/images/fb_icon_325x325.png';
const APPLE_LOGO =
  'https://appleid.cdn-apple.com/appleid/button/logo?border=false&color=white&scale=2&size=44';

/** Provider buttons stay visible in the marketplace even when OAuth is not configured yet. */
export function SocialSignIn({ registration }: { registration?: Registration }) {
  const [message, setMessage] = useState('');

  return (
    <div className="mt-3">
      <div className="flex items-center justify-center gap-3" aria-label="Sign-in options">
        <GoogleSignIn registration={registration} alwaysVisible iconOnly />
        <Button
          type="button"
          variant="ghost"
          aria-label={registration ? 'Sign up with Facebook' : 'Sign in with Facebook'}
          title={registration ? 'Sign up with Facebook' : 'Sign in with Facebook'}
          className="bg-muted/60 hover:bg-muted size-14 shrink-0 rounded-full border-0 p-0 text-[#1c1e21] shadow-none"
          onClick={() =>
            setMessage('Facebook sign-in is not connected to the authentication service yet.')
          }
        >
          <img
            src={FACEBOOK_LOGO}
            alt=""
            aria-hidden="true"
            className="size-8 rounded-full object-contain"
          />
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-label={registration ? 'Sign up with Apple' : 'Sign in with Apple'}
          title={registration ? 'Sign up with Apple' : 'Sign in with Apple'}
          className="bg-muted/60 hover:bg-muted size-14 shrink-0 rounded-full border-0 p-0 text-black shadow-none"
          onClick={() =>
            setMessage('Apple sign-in is not connected to the authentication service yet.')
          }
        >
          <img
            src={APPLE_LOGO}
            alt=""
            aria-hidden="true"
            className="size-10 rounded-full object-contain"
          />
        </Button>
      </div>
      {message ? (
        <p role="alert" className="text-destructive text-sm">
          {message}
        </p>
      ) : null}
    </div>
  );
}
