'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@mitdrone/auth';
import { applyApiError } from '@mitdrone/sdk';
import { loginSchema, type LoginRequest } from '@mitdrone/types';
import { Button, Form, toast } from '@mitdrone/ui';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { RootError, TextField } from '@/components/forms/fields';
import { env } from '@/lib/env';
import { resolvePostAuthPath } from '@/lib/post-auth';
import { useCartCount } from '@/stores/cart';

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

const FACEBOOK_LOGO = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#1877F2" d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
  </svg>
);

const APPLE_LOGO = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="currentColor"
      d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
    />
  </svg>
);

function SocialButton({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <Button
      type="button"
      variant="outline"
      className="size-12 rounded-full [&_svg]:size-6"
      aria-label={`Sign in with ${label}`}
      onClick={() => toast.info(`${label} sign in is coming soon.`)}
    >
      {icon}
    </Button>
  );
}

export function LoginFormFields({ onSuccess }: { onSuccess?: () => void }) {
  const { login } = useAuth();
  const form = useForm<LoginRequest>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  return (
    <>
      <Form {...form}>
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async (values) => {
            try {
              await login(values);
              onSuccess?.();
            } catch (error) {
              applyApiError(form, error);
            }
          })}
        >
          <RootError message={form.formState.errors.root?.message} />
          <TextField
            control={form.control}
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
          />
          <TextField
            control={form.control}
            name="password"
            label="Password"
            type="password"
            autoComplete="current-password"
          />
          <div className="text-right text-sm">
            <Link href="/forgot-password" className="text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
            Sign in
          </Button>
        </form>
      </Form>
      <div className="mt-6 space-y-4">
        <div className="flex items-center gap-3">
          <span className="bg-border h-px flex-1" />
          <span className="text-muted-foreground whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider">
            or continue with
          </span>
          <span className="bg-border h-px flex-1" />
        </div>
        <div className="flex justify-center gap-3">
          <SocialButton icon={GOOGLE_SVG} label="Google" />
          <SocialButton icon={FACEBOOK_LOGO} label="Facebook" />
          <SocialButton icon={APPLE_LOGO} label="Apple" />
        </div>
      </div>
      {env.NEXT_PUBLIC_ENABLE_MOCKS === 'true' ? (
        <div className="space-y-2 rounded-lg border border-dashed p-3 text-sm">
          <p className="font-medium">Demo account</p>
          <p className="text-muted-foreground">ibrahim@mitdrone.test · Password123!</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              form.setValue('email', 'ibrahim@mitdrone.test');
              form.setValue('password', 'Password123!');
            }}
          >
            Fill demo details
          </Button>
        </div>
      ) : null}
    </>
  );
}

export function LoginForm() {
  const next = useSearchParams().get('next');
  const router = useRouter();
  const cartCount = useCartCount();
  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : '/register';

  return (
    <>
      <div className="space-y-1 pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
      </div>
      <LoginFormFields
        onSuccess={() => {
          toast.success('Welcome back');
          router.replace(resolvePostAuthPath(next, cartCount));
          router.refresh();
        }}
      />
      <p className="text-muted-foreground text-center text-sm">
        New to Mitdrone?{' '}
        <Link href={registerHref} className="text-primary font-medium hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
