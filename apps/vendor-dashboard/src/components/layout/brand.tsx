import Image from 'next/image';
import Link from 'next/link';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/dashboard"
      aria-label="Mitdrone Seller Hub"
      className="inline-flex items-center gap-2 font-semibold tracking-tight"
    >
      <Image
        src="/MT Logo.png"
        alt=""
        width={40}
        height={40}
        className="size-9 shrink-0 object-contain"
        priority
      />
      {compact ? null : (
        <span className="text-lg">
          Mitdrone <span className="text-muted-foreground font-normal">Seller Hub</span>
        </span>
      )}
    </Link>
  );
}
