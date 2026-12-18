'use client';

import { useAuth } from '@mitdrone/auth';
import {
  Avatar,
  AvatarFallback,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Skeleton,
  toast,
} from '@mitdrone/ui';
import { initials } from '@mitdrone/utils';
import {
  Gift,
  Heart,
  LogOut,
  Package,
  PackageCheck,
  RotateCcw,
  Settings,
  Store,
  User,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function AccountMenu() {
  const { status, user, logout } = useAuth();
  const router = useRouter();
  const [guestMenuOpen, setGuestMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);

  if (status === 'loading') return <Skeleton className="size-10 rounded-full" />;
  if (!user) {
    return (
      <>
        <DropdownMenu open={guestMenuOpen} onOpenChange={setGuestMenuOpen}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="h-auto gap-2 px-2 py-1 text-left hover:bg-transparent"
              onMouseEnter={() => setGuestMenuOpen(true)}
            >
              <UserRound className="size-6 shrink-0" />
              <span className="hidden flex-col leading-tight md:flex">
                <span className="text-xs font-normal">Welcome</span>
                <span className="text-xs font-semibold">Sign in / Register</span>
              </span>
            </Button>
            <Link
              href="/register"
              className="dark:text-muted-foreground dark:hover:text-foreground hover:bg-primary/20 flex h-9 items-center justify-center rounded-full text-center text-sm text-[#777] hover:text-[#171717]"
            >
              Register
            </Link>
          </div>
          <DropdownMenuSeparator className="dark:bg-border my-2 bg-[#e5e5e5]" />
          <nav aria-label="Account links" className="space-y-0.5 py-1">
            <DropdownMenuItem asChild>
              <Link
                href="/account/orders"
                className="dark:text-muted-foreground dark:focus:bg-accent dark:focus:text-foreground h-10 rounded-md px-2.5 text-[15px] text-[#454545] focus:bg-[#f3f3f3] focus:text-[#171717]"
              >
                <Package /> My Orders
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link
                href="/wishlist"
                className="dark:text-muted-foreground dark:focus:bg-accent dark:focus:text-foreground h-10 rounded-md px-2.5 text-[15px] text-[#454545] focus:bg-[#f3f3f3] focus:text-[#171717]"
              >
                <Heart /> Wish List
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link
                href="/support/track-order"
                className="dark:text-muted-foreground dark:focus:bg-accent dark:focus:text-foreground h-10 rounded-md px-2.5 text-[15px] text-[#454545] focus:bg-[#f3f3f3] focus:text-[#171717]"
              >
                <PackageCheck /> Track My Orders
              </Link>
            </DropdownMenuItem>
          </nav>
          <DropdownMenuSeparator className="dark:bg-border my-2 bg-[#e5e5e5]" />
          <nav aria-label="More account links" className="space-y-0.5 py-1">
            <DropdownMenuItem asChild>
              <Link
                href="/account"
                className="dark:text-muted-foreground dark:focus:bg-accent dark:focus:text-foreground h-10 rounded-md px-2.5 text-[15px] text-[#777] focus:bg-[#f3f3f3] focus:text-[#171717]"
              >
                <Settings /> Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a
                href="/seller/login"
                className="dark:text-muted-foreground dark:focus:bg-accent dark:focus:text-foreground h-10 rounded-md px-2.5 text-[15px] text-[#777] focus:bg-[#f3f3f3] focus:text-[#171717]"
              >
                Sign in
              </Button>
              <Link
                href="/register"
                className="dark:text-muted-foreground dark:hover:text-foreground hover:bg-primary/20 flex h-9 items-center justify-center rounded-full text-center text-sm text-[#777] hover:text-[#171717]"
              >
                Register
              </Link>
            </div>
            <DropdownMenuSeparator className="dark:bg-border my-2 bg-[#e5e5e5]" />
            <nav aria-label="Account links" className="space-y-0.5 py-1">
              <DropdownMenuItem asChild>
                <Link
                  href="/account/orders"
                  className="dark:text-muted-foreground dark:focus:bg-accent dark:focus:text-foreground h-10 rounded-md px-2.5 text-[15px] text-[#454545] focus:bg-[#f3f3f3] focus:text-[#171717]"
                >
                  <Package /> My Orders
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/wishlist"
                  className="dark:text-muted-foreground dark:focus:bg-accent dark:focus:text-foreground h-10 rounded-md px-2.5 text-[15px] text-[#454545] focus:bg-[#f3f3f3] focus:text-[#171717]"
                >
                  <Heart /> Wish List
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/support/track-order"
                  className="dark:text-muted-foreground dark:focus:bg-accent dark:focus:text-foreground h-10 rounded-md px-2.5 text-[15px] text-[#454545] focus:bg-[#f3f3f3] focus:text-[#171717]"
                >
                  <PackageCheck /> Track My Orders
                </Link>
              </DropdownMenuItem>
            </nav>
            <DropdownMenuSeparator className="dark:bg-border my-2 bg-[#e5e5e5]" />
            <nav aria-label="More account links" className="space-y-0.5 py-1">
              <DropdownMenuItem asChild>
                <Link
                  href="/account"
                  className="dark:text-muted-foreground dark:focus:bg-accent dark:focus:text-foreground h-10 rounded-md px-2.5 text-[15px] text-[#777] focus:bg-[#f3f3f3] focus:text-[#171717]"
                >
                  <Settings /> Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a
                  href={`${env.NEXT_PUBLIC_VENDOR_URL}/login`}
                  className="dark:text-muted-foreground dark:focus:bg-accent dark:focus:text-foreground h-10 rounded-md px-2.5 text-[15px] text-[#777] focus:bg-[#f3f3f3] focus:text-[#171717]"
                >
                  <Store /> Sell on Mitdrone
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/support/returns"
                  className="dark:text-muted-foreground dark:focus:bg-accent dark:focus:text-foreground h-10 rounded-md px-2.5 text-[15px] text-[#777] focus:bg-[#f3f3f3] focus:text-[#171717]"
                >
                  <RotateCcw /> Return &amp; refund policy
                </Link>
              </DropdownMenuItem>
            </nav>
          </DropdownMenuContent>
        </DropdownMenu>
        <LoginModal open={loginOpen} onOpenChange={setLoginOpen} />
      </>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Account menu">
          <Avatar className="size-8">
            <AvatarFallback>{initials(user.name)}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 max-w-[calc(100vw-2rem)] sm:w-64">
        <DropdownMenuLabel className="truncate">{user.name}</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link href="/account">
            <User /> My account
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/account/orders">
            <Package /> Orders
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/support/track-order">
            <Package /> Track my Order
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/account">
            <Heart /> Wishlist
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/account/referrals">
            <Gift /> Referrals
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={async () => {
            try {
              await logout();
              toast.success('You have been signed out');
              router.push('/');
            } catch {
              toast.error('Could not sign out. Please try again.');
            }
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
