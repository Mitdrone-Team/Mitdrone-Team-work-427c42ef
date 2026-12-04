'use client';

import { Badge, Button } from '@mitdrone/ui';
import { formatDateTime, formatMoney } from '@mitdrone/utils';
import {
  BadgeCheck,
  CalendarClock,
  ClipboardList,
  CreditCard,
  MapPin,
  PlayCircle,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Wrench,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState, useEffect } from 'react';

import type { Category, LiveSession, Manufacturer, Product, ServiceListing } from '@mitdrone/types';
import type { ReactNode } from 'react';

import { ProductGrid } from '@/components/product/product-card';
import { RatingStars } from '@/components/product/rating-stars';


export function SectionHeader({
  title,
  description,
  href,
  linkLabel = 'View all',
}: {
  title: ReactNode;
  description?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
      </div>
      {href ? (
        <Link href={href} className="text-primary shrink-0 text-sm font-medium hover:underline">
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

export const Section = ({ children, className }: { children: ReactNode; className?: string }) => (
  <section className={`container py-10 ${className ?? ''}`}>{children}</section>
);

export function Hero({
  backendHealth,
}: {
  backendHealth?: { status?: string; service?: string } | undefined;
}) {
  const heroImages = [
    '/hero image section/cemrecan-yurtman-LQiGGt3Bt1Q-unsplash.jpg',
    '/hero image section/david-henrichs-72AYEEBJpz4-unsplash.jpg',
    '/hero image section/dose-media-DiTiYQx0mh4-unsplash.jpg',
    '/hero image section/jonathan-lampel-L9wrEGJjRdo-unsplash.jpg',
  ];
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % heroImages.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [heroImages.length]);

  return (
    <section className="marketplace-hero relative overflow-hidden border-b">
      <div className="absolute inset-0 z-0">
        {heroImages.map((src, i) => (
          <Image
            key={src}
            src={src}
            alt=""
            fill
            priority={i === 0}
            sizes="100vw"
            className={`absolute inset-0 object-cover transition-opacity duration-1000 ${
              i === currentIndex ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        <div className="absolute inset-0 bg-black/30" />
      </div>
      <div className="container relative z-10 grid items-center gap-4 py-6 sm:py-5 lg:grid-cols-[1.05fr_0.95fr] lg:gap-6 lg:py-5">
        <div className="relative space-y-6">
          <Badge className="marketplace-hero-badge gap-1.5 rounded-full px-3 py-1">
            <ShieldCheck className="size-3.5" aria-hidden="true" /> Verified sellers · Buyer
            protection
          </Badge>
          {backendHealth ? (
            <Badge
              variant={backendHealth.status === 'ok' ? 'default' : 'destructive'}
              className="marketplace-hero-badge gap-1.5 rounded-full px-3 py-1"
            >
              {backendHealth.service} backend · {backendHealth.status}
            </Badge>
          ) : null}
          <div className="space-y-4">
            <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Find the right drone for{' '}
              <span className="marketplace-hero-highlight">the work ahead.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
              Shop drones, equipment and services for mapping, agriculture, inspection and more.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-xs font-medium text-white/80 sm:text-sm">
            <span className="inline-flex items-center gap-1.5">
              <BadgeCheck className="size-4 text-white" aria-hidden="true" /> Verified sellers
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-white" aria-hidden="true" /> Buyer protection
            </span>
          </div>
        </div>
        <div className="marketplace-hero-visual relative isolate min-h-[200px] overflow-hidden rounded-[2rem] border sm:min-h-[180px] md:min-h-[220px] lg:min-h-[260px] xl:min-h-[300px]">
          <div className="marketplace-hero-orbit marketplace-hero-orbit-one" />
          <div className="marketplace-hero-orbit marketplace-hero-orbit-two" />
          <Image
            src="/hero-drone.jpg"
            alt="Camera drone flying over a landscape"
            fill
            priority
            sizes="(min-width:1024px) 45vw, 100vw"
            className="relative z-10 object-cover"
          />
          <div className="marketplace-hero-float marketplace-hero-float-top absolute left-4 top-4 z-20 flex items-center gap-2 rounded-2xl border px-3 py-2.5 shadow-lg backdrop-blur-md sm:left-6 sm:top-6">
            <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
              <BadgeCheck className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-xs font-semibold sm:text-sm">Drone marketplace</span>
              <span className="block text-[10px] opacity-75 sm:text-xs">Shop with confidence</span>
            </span>
          </div>
          <div className="marketplace-hero-float marketplace-hero-float-bottom absolute bottom-4 right-4 z-20 rounded-2xl border px-4 py-3 shadow-lg backdrop-blur-md sm:bottom-6 sm:right-6">
            <span className="block text-[10px] font-medium uppercase tracking-[0.18em] opacity-70 sm:text-xs">
              One marketplace
            </span>
            <span className="mt-1 block text-sm font-semibold sm:text-base">
              Drones · Gear · Services
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

const ENTRIES = [
  {
    title: 'Buy drones',
    text: 'New, used and refurbished drones from verified sellers.',
    href: '/products?kind=drone',
    icon: ShoppingBag,
    cta: 'Shop drones',
  },
  {
    title: 'Sell drones',
    text: 'List your drone or equipment and reach verified buyers.',
    href: '/sell',
    icon: Store,
    cta: 'Start selling',
  },
  {
    title: 'Access drone services',
    text: 'Mapping, spraying, inspection and more from vetted operators.',
    href: '/services',
    icon: Wrench,
    cta: 'Find a service',
  },
  {
    title: 'Rent a drone',
    text: 'Daily, weekly or monthly rentals, with or without a pilot.',
    href: '/rent',
    icon: CalendarClock,
    cta: 'Rent now',
  },
];

export function EntryCards() {
  return (
    <Section className="-mt-2 pb-2">
      <ul className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {ENTRIES.map(({ title, text, href, icon: Icon, cta }) => (
          <li key={title}>
            <Link
              href={href}
              className="bg-card shadow-soft hover:shadow-card group flex h-full flex-col gap-3 rounded-xl border p-5 transition-shadow"
            >
              <span className="bg-accent text-accent-foreground flex size-10 items-center justify-center rounded-lg">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="text-lg font-semibold">{title}</span>
              <span className="text-muted-foreground text-sm">{text}</span>
              <span className="text-primary mt-auto text-sm font-medium group-hover:underline">
                {cta} →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function DealsSection({ products }: { products: Product[] }) {
  if (!products.length) return null;
  return (
    <Section>
      <SectionHeader
        title={<> Deals of the Week</>}
        description="Limited-time prices from verified sellers."
        href="/offers"
      />
      <ProductGrid products={products.slice(0, 5)} />
    </Section>
  );
}

export function CategoryTiles({ categories }: { categories: Category[] }) {
  const displayCategories = categories.slice(0, 4);
  return (
    <Section>
      <SectionHeader title="Shop by category" href="/products" linkLabel="View all" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {displayCategories.map((c) => (
          <li key={c.id}>
            <Link
              href={`/categories/${c.slug}`}
              className="bg-card hover:border-primary/50 hover:bg-accent/40 flex h-full flex-col justify-between gap-1 rounded-xl border p-4 transition-colors"
            >
              <span className="text-sm font-medium">{c.name}</span>
              <span className="text-muted-foreground text-xs">
                {c.productCount} {c.productCount === 1 ? 'item' : 'items'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function FeaturedSection({ products }: { products: Product[] }) {
  return (
    <Section>
      <SectionHeader title="Featured drones" href="/products?featured=true" />
      <ProductGrid products={products.slice(0, 10)} />
    </Section>
  );
}

export function EquipmentAccessoriesSection({
  equipment,
  accessories,
}: {
  equipment: Product[];
  accessories: Product[];
}) {
  const [activeTab, setActiveTab] = useState<'equipment' | 'accessories'>('equipment');
  if (!equipment.length && !accessories.length) return null;
  return (
    <Section>
      <SectionHeader title="Equipment & Accessories" href="/products" />
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Equipment type">
          {equipment.length > 0 && (
            <button
              role="tab"
              aria-selected={activeTab === 'equipment'}
              aria-controls="equipment-panel"
              id="equipment-tab"
              onClick={() => setActiveTab('equipment')}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                activeTab === 'equipment'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted hover:bg-accent'
              }`}
            >
              Equipment ({equipment.length})
            </button>
          )}
          {accessories.length > 0 && (
            <button
              role="tab"
              aria-selected={activeTab === 'accessories'}
              aria-controls="accessories-panel"
              id="accessories-tab"
              onClick={() => setActiveTab('accessories')}
              className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                activeTab === 'accessories'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted hover:bg-accent'
              }`}
            >
              Accessories ({accessories.length})
            </button>
          )}
        </div>
        <div
          role="tabpanel"
          id="equipment-panel"
          aria-labelledby="equipment-tab"
          className={`animate-in fade-in ${activeTab !== 'equipment' ? 'hidden' : ''}`}
        >
          {equipment.length > 0 && <ProductGrid products={equipment.slice(0, 5)} />}
        </div>
        <div
          role="tabpanel"
          id="accessories-panel"
          aria-labelledby="accessories-tab"
          className={`animate-in fade-in ${activeTab !== 'accessories' ? 'hidden' : ''}`}
        >
          {accessories.length > 0 && <ProductGrid products={accessories.slice(0, 5)} />}
        </div>
      </div>
    </Section>
  );
}

export function ServicesSpotlight({ services }: { services: ServiceListing[] }) {
  const steps = [
    { icon: ClipboardList, label: 'Choose a service' },
    { icon: MapPin, label: 'Add location and size' },
    { icon: BadgeCheck, label: 'Compare verified quotes' },
  ];
  return (
    <section className="bg-muted/40 border-y py-12">
      <div className="container grid gap-10 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-5">
          <Badge variant="secondary">Drone services</Badge>
          <h2 className="text-3xl font-semibold tracking-tight">
            Need your farm mapped? Your site surveyed?
          </h2>
          <p className="text-muted-foreground">
            Tell us what you need done. Verified operators near you send quotes, and you pick the
            best one.
          </p>
          <ol className="space-y-3">
            {steps.map(({ icon: Icon, label }, i) => (
              <li key={label} className="flex items-center gap-3 text-sm font-medium">
                <span
                  className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full"
                  aria-hidden="true"
                >
                  <Icon className="size-4" />
                </span>
                <span>
                  <span className="sr-only">Step {i + 1}: </span>
                  {label}
                </span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/services/find">Find a service</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/services/post-project">Post a project</Link>
            </Button>
          </div>
        </div>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {services.slice(0, 4).map((s) => (
            <li key={s.id}>
              <Link
                href={`/services/${s.slug}`}
                className="bg-card shadow-soft hover:shadow-card flex h-full flex-col gap-2 rounded-xl border p-4 transition-shadow"
              >
                <span className="font-medium leading-snug">{s.title}</span>
                {s.vendor ? (
                  <span className="text-muted-foreground text-xs">
                    {s.vendor.name} · {s.vendor.city}
                  </span>
                ) : null}
                <RatingStars rating={s.rating} count={s.reviewCount} />
                <span className="mt-auto text-sm font-semibold">
                  {s.startingPrice ? `From ${formatMoney(s.startingPrice)}` : 'Request a quote'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function LiveStrip({ sessions }: { sessions: LiveSession[] }) {
  if (!sessions.length) return null;
  return (
    <Section>
      <SectionHeader
        title="Mitdrone Live"
        description="Watch demos, ask questions, then buy."
        href="/live"
      />
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {sessions.map((s) => (
          <li key={s.id}>
            <Link
              href={`/live/${s.id}`}
              className="bg-card shadow-soft hover:shadow-card group flex h-full flex-col gap-2 rounded-xl border p-4 transition-shadow"
            >
              <span className="flex items-center gap-2">
                {s.status === 'live' ? (
                  <Badge
                    variant="destructive"
                    className="bg-destructive text-destructive-foreground gap-1"
                  >
                    <span
                      className="size-1.5 animate-pulse rounded-full bg-current"
                      aria-hidden="true"
                    />{' '}
                    Live
                  </Badge>
                ) : (
                  <Badge variant="secondary">{s.status === 'ended' ? 'Replay' : 'Upcoming'}</Badge>
                )}
                {s.status === 'live' ? (
                  <span className="text-muted-foreground text-xs">{s.viewerCount} watching</span>
                ) : null}
              </span>
              <span className="flex items-start gap-2 font-medium leading-snug">
                <PlayCircle className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {s.title}
              </span>
              <span className="text-muted-foreground mt-auto text-xs">
                {s.hostName} · {formatDateTime(s.startsAt)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const TRUSTED_BRANDS = [
  { name: 'DJI', style: 'font-extrabold italic tracking-tight' },
  { name: 'AUTEL', subname: 'ROBOTICS', style: 'font-bold tracking-wide' },
  { name: 'Parrot', style: 'font-serif text-2xl' },
  { name: 'SKYDIO', style: 'font-bold tracking-tight' },
  { name: 'YUNEEC', style: 'font-extrabold tracking-wide' },
  { name: 'HIKVISION', style: 'font-bold italic tracking-tight' },
  { name: 'Insta360', style: 'font-extrabold tracking-tight' },
];

export function BrandsManufacturersStrip({ manufacturers }: { manufacturers: Manufacturer[] }) {
  return (
    <Section className="py-12">
      <SectionHeader
        title="Brands & Manufacturers"
        description="Global brands and Nigerian makers shaping the future of flight."
        href="/manufacturers"
        linkLabel="Explore all"
      />
      <div className="space-y-8">
        <div>
          <h3 className="mb-4 text-lg font-semibold">Global Brands</h3>
          <div className="from-card via-muted/50 to-primary/10 relative isolate overflow-hidden rounded-3xl border bg-gradient-to-br px-5 py-10 shadow-sm sm:px-8">
            <div className="bg-primary/10 pointer-events-none absolute -left-16 -top-20 size-56 rounded-full blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 right-0 size-64 rounded-full bg-sky-400/10 blur-3xl" />
            <div className="brand-marquee">
              <div className="brand-marquee-track">
                {[false, true].map((isDuplicate) => (
                  <ul
                    key={isDuplicate ? 'duplicate' : 'brands'}
                    aria-hidden={isDuplicate || undefined}
                    className="flex shrink-0 items-center gap-4 px-2 sm:gap-5 sm:px-3 lg:gap-6"
                  >
                    {TRUSTED_BRANDS.map((brand) => (
                      <li
                        key={brand.name}
                        className="bg-background/85 text-foreground/85 border-border/70 flex min-h-20 min-w-36 items-center justify-center gap-1 rounded-2xl border px-5 py-4 text-center shadow-lg shadow-black/5 backdrop-blur-sm sm:min-h-24 sm:min-w-40"
                        aria-label={isDuplicate ? undefined : brand.name}
                      >
                        <span className={brand.style}>{brand.name}</span>
                        {brand.subname ? (
                          <span className="self-end pb-0.5 text-[8px] font-semibold tracking-widest">
                            {brand.subname}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            </div>
          </div>
        </div>
        {manufacturers.length > 0 && (
          <div>
            <h3 className="mb-4 text-lg font-semibold">Nigerian Manufacturers</h3>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3">
              {manufacturers.slice(0, 3).map((m) => (
                <li key={m.id}>
                  <Link
                    href={`/manufacturers/${m.slug}`}
                    className="bg-card shadow-soft hover:shadow-card flex h-full flex-col gap-3 rounded-xl border p-5 transition-shadow"
                  >
                    <span className="flex items-center gap-2 text-lg font-semibold">
                      {m.name}
                      {m.verified ? (
                        <BadgeCheck className="text-primary size-4" aria-label="Verified" />
                      ) : null}
                      <Badge variant="success" className="ml-auto">
                        Nigerian
                      </Badge>
                    </span>
                    <span className="text-muted-foreground line-clamp-2 text-sm">
                      {m.description}
                    </span>
                    <span className="mt-auto flex flex-wrap gap-1">
                      {m.capabilities.slice(0, 3).map((c) => (
                        <Badge key={c} variant="secondary">
                          {c}
                        </Badge>
                      ))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Section>
  );
}

export function TrustBar() {
  const items = [
    { icon: BadgeCheck, title: 'Verified sellers', text: 'KYC-checked businesses and individuals' },
    {
      icon: ShieldCheck,
      title: 'Buyer Protection',
      text: 'Get your money back if it is not as described',
    },
    { icon: CreditCard, title: 'Secure payments', text: 'Paid out only after delivery' },
    {
      icon: Truck,
      title: 'Nationwide delivery',
      text: 'Tracked shipping to all 36 states and FCT',
    },
  ];
  return (
    <Section>
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {items.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <Icon className="text-primary mt-0.5 size-6 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium">{title}</p>
              <p className="text-muted-foreground text-sm">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function HomeSearchBar() {
  return (
    <Section className="py-6">
      <form action="/search" className="mx-auto max-w-3xl">
        <label className="relative flex items-center gap-3">
          <Search className="text-muted-foreground absolute left-4 size-5" aria-hidden="true" />
          <input
            type="search"
            name="q"
            placeholder="Search drones, equipment, services, operators..."
            className="bg-background border-input placeholder:text-muted-foreground focus:border-primary focus:ring-primary/20 h-14 w-full rounded-xl border px-12 py-3 text-base focus:outline-none focus:ring-2"
            autoComplete="off"
          />
          <span className="text-muted-foreground absolute right-4 hidden text-sm sm:block">
            Press <kbd className="bg-muted rounded px-1.5 py-0.5 font-mono text-[11px]">/</kbd> to
            focus
          </span>
        </label>
        <p className="text-muted-foreground mt-3 text-center text-sm">
          Find drones, accessories, services & verified operators across Nigeria
        </p>
      </form>
    </Section>
  );
}

const TESTIMONIALS = [
  {
    quote:
      'Mitdrone made it incredibly easy to find the right mapping drone for our agricultural survey. Verified seller, secure payment, delivered on time.',
    author: 'Chidi Okonkwo',
    role: 'Precision Agriculture Lead, GreenField Farms',
    avatar: 'CO',
  },
  {
    quote:
      'We listed our used enterprise drones and had qualified buyers within days. The buyer protection gave us confidence throughout the process.',
    author: 'Aisha Bello',
    role: 'Operations Manager, SkyTech Solutions',
    avatar: 'AB',
  },
  {
    quote:
      'The service finder connected us with a certified operator for powerline inspection in Kaduna. Professional, insured, and competitive pricing.',
    author: 'Eng. Musa Ibrahim',
    role: 'Project Engineer, PowerGrid Nigeria',
    avatar: 'MI',
  },
];

export function TestimonialsSection() {
  return (
    <Section className="bg-muted/30 rounded-3xl border">
      <SectionHeader
        title="Trusted by Professionals Across Nigeria"
        description="See what our customers say about their experience."
      />
      <div className="grid gap-6 md:grid-cols-3">
        {TESTIMONIALS.map((t, i) => (
          <article
            key={i}
            className="bg-card rounded-2xl border p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-full text-lg font-semibold">
                {t.avatar}
              </div>
              <div>
                <div className="flex gap-0.5" aria-label="5 star rating">
                  {[...Array(5)].map((_, i) => (
                    <svg
                      key={i}
                      className="size-5 text-amber-400"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>
              </div>
            </div>
            <p className="text-muted-foreground mb-4 leading-relaxed">{t.quote}</p>
            <div>
              <p className="font-medium">{t.author}</p>
              <p className="text-muted-foreground text-sm">{t.role}</p>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}

export function NewsletterSection() {
  return (
    <Section className="bg-primary text-primary-foreground rounded-3xl border-0">
      <div className="container mx-auto max-w-3xl py-12 text-center lg:py-16">
        <div className="space-y-6">
          <div className="bg-primary-foreground/10 mx-auto w-fit rounded-full px-4 py-2 text-sm font-medium">
            Stay Updated
          </div>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Get the latest drone deals & insights
          </h2>
          <p className="text-primary-foreground/80 mx-auto max-w-xl">
            New arrivals, exclusive offers, industry news, and tips for getting the most from your
            drone. No spam, unsubscribe anytime.
          </p>
          <form
            className="mx-auto flex max-w-md flex-col gap-3 sm:flex-row"
            action="/newsletter"
            method="POST"
          >
            <label className="sr-only" htmlFor="email">
              Email address
            </label>
            <input
              type="email"
              id="email"
              name="email"
              placeholder="Enter your email"
              required
              className="bg-primary-foreground/10 border-primary-foreground/20 text-primary-foreground placeholder:text-primary-foreground/50 focus:border-primary-foreground/50 focus:ring-primary-foreground/30 flex-1 rounded-xl border px-5 py-3 focus:outline-none focus:ring-2"
            />
            <Button
              type="submit"
              className="bg-primary-foreground text-primary hover:bg-primary-foreground/90 rounded-xl px-6 py-3 font-medium"
            >
              Subscribe
            </Button>
          </form>
          <p className="text-primary-foreground/60 text-xs">
            By subscribing, you agree to our{' '}
            <a href="/privacy" className="hover:text-primary-foreground underline">
              Privacy Policy
            </a>
            .
          </p>
        </div>
      </div>
    </Section>
  );
}

export function LiveSessionsPreview({ sessions }: { sessions: LiveSession[] }) {
  if (!sessions.length) return null;
  return (
    <Section>
      <SectionHeader
        title="Mitdrone Live"
        description="Watch live demos, ask questions, then buy."
        href="/live"
      />
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {sessions.slice(0, 4).map((s) => (
          <li key={s.id}>
            <Link
              href={`/live/${s.id}`}
              className="bg-card shadow-soft hover:shadow-card group flex h-full flex-col gap-2 rounded-xl border p-4 transition-shadow"
            >
              <div className="bg-muted relative aspect-video overflow-hidden rounded-lg">
                {s.thumbnailUrl ? (
                  <Image
                    src={s.thumbnailUrl}
                    alt=""
                    fill
                    sizes="(min-width:1024px) 25vw, (min-width:640px) 50vw, 100vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <PlayCircle className="text-muted-foreground/50 size-12" aria-hidden="true" />
                  </div>
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover:opacity-100">
                  <PlayCircle className="size-14 text-white" aria-hidden="true" />
                </div>
                <span className="absolute left-2 top-2">
                  {s.status === 'live' ? (
                    <Badge
                      variant="destructive"
                      className="bg-destructive text-destructive-foreground gap-1"
                    >
                      <span
                        className="size-1.5 animate-pulse rounded-full bg-current"
                        aria-hidden="true"
                      />{' '}
                      Live
                    </Badge>
                  ) : s.status === 'ended' ? (
                    <Badge variant="secondary">Replay</Badge>
                  ) : (
                    <Badge variant="outline">Upcoming</Badge>
                  )}
                </span>
              </div>
              <span className="flex items-start gap-2 font-medium leading-snug">
                <PlayCircle className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {s.title}
              </span>
              <span className="text-muted-foreground mt-auto text-xs">
                {s.hostName} · {formatDateTime(s.startsAt)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
