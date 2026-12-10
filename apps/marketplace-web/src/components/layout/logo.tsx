import Image from 'next/image';
import Link from 'next/link';

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="Mitdrone home"
      className={`inline-flex items-center gap-2 font-semibold tracking-tight ${className ?? ''}`}
    >
      <Image
        src="/images/branding/mitdrone-logo.png"
        alt="Mitdrone"
        width={1230}
        height={1278}
        className="size-10 object-contain"
        priority
      />
      <span className="text-base font-semibold">Mitdrone</span>
    </Link>
  );
}
