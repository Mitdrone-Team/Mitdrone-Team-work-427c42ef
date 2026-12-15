'use client';

import Link from 'next/link';

import type { ComponentProps } from 'react';

/** Client-side navigation for internal links, plain anchors for other origins and the Seller Hub. */
export function NavLink({ href, children, ...props }: ComponentProps<'a'> & { href: string }) {
  if (/^https?:\/\//.test(href) || href === '/seller' || href.startsWith('/seller/')) {
    return (
      <a href={href} {...props}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} {...props}>
      {children}
    </Link>
  );
}
