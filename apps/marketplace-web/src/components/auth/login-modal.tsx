'use client';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@mitdrone/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { LoginFormFields } from '@/components/auth/login-form';
import { resolvePostAuthPath } from '@/lib/post-auth';
import { useCartCount } from '@/stores/cart';

export function LoginModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const cartCount = useCartCount();

  const handleSuccess = () => {
    onOpenChange(false);
    const next = new URLSearchParams(window.location.search).get('next');
    router.replace(resolvePostAuthPath(next, cartCount));
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg gap-5">
        <DialogHeader>
          <DialogTitle>Sign in</DialogTitle>
          <DialogDescription>Manage your orders, wishlist and account.</DialogDescription>
        </DialogHeader>
        <LoginFormFields onSuccess={handleSuccess} />
        <p className="text-muted-foreground text-center text-sm">
          New to Mitdrone?{' '}
          <Link href="/register" className="text-primary font-medium hover:underline">
            Create an account
          </Link>
        </p>
      </DialogContent>
    </Dialog>
  );
}
