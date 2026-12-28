import Image from 'next/image';
import Link from 'next/link';

export function Brand({
  compact = false,
  logoClassName = 'size-8',
}: {
  compact?: boolean;
  logoClassName?: string;
}) {
  return (
    <Link
      href="/dashboard"
      aria-label="Mitdrone Seller Hub"
      className="inline-flex items-center gap-2 font-semibold tracking-tight"
    >
      <Image
        // Keep this relative so it resolves under /seller locally and at
        // the storefront rewrite, and at / on the standalone Vercel app.
        src="images/branding/mitdrone-logo.png"
        alt="Mitdrone"
        width={1230}
        height={1278}
        className={`${logoClassName} object-contain`}
        priority
        unoptimized
      />
      {compact ? null : (
        <span className="text-lg">
          Mitdrone <span className="text-muted-foreground font-normal">Seller Hub</span>
        </span>
      )}
    </Link>
  );
}
