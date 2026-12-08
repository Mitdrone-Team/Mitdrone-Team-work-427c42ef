'use client';

import { cn } from '@mitdrone/ui';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Supplied hero background photographs (public/images/hero image section/). */
const HERO_IMAGES = [
  {
    src: '/images/hero image section/david-henrichs-72AYEEBJpz4-unsplash.jpg',
    alt: 'Professional drone flying over a scenic landscape',
  },
  {
    src: '/images/hero image section/dose-media-DiTiYQx0mh4-unsplash.jpg',
    alt: 'Aerial drone operations over open terrain',
  },
  {
    src: '/images/hero image section/shalom-de-leon--Pk61BMz-sY-unsplash.jpg',
    alt: 'Drone in flight against a bright sky',
  },
  {
    src: '/images/hero image section/jonathan-lampel-L9wrEGJjRdo-unsplash.jpg',
    alt: 'Aerial drone photography view',
  },
] as const;

const ROTATION_MS = 4000;
const BLUR_AMOUNT = '[3px]';
const SCALE_AMOUNT = '[1.06]';

export function HeroSlideshow({ className }: { className?: string }) {
  const [index, setIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const goTo = useCallback((next: number) => setIndex(next % HERO_IMAGES.length), []);

  const next = useCallback(() => goTo(index + 1), [index, goTo]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const start = useCallback(() => {
    if (timerRef.current !== null) return;
    timerRef.current = setInterval(next, ROTATION_MS);
  }, [next]);

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      stop();
      return;
    }
    start();
    return stop;
  }, [reducedMotion, start, stop]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        stop();
      } else if (!reducedMotion) {
        stop();
        start();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      stop();
    };
  }, [reducedMotion, start, stop]);

  return (
    <div
      className={cn(
        'relative h-[150px] w-full select-none overflow-hidden sm:h-[210px] lg:h-[270px]',
        className,
      )}
    >
      {/* Subtle translucent overlay for text contrast (uniform colour, not a gradient). */}
      <div className="absolute inset-0 z-0 bg-black/25" aria-hidden="true" />
      {HERO_IMAGES.map((image, i) => (
        <Image
          key={i}
          src={image.src}
          alt={image.alt}
          fill
          sizes="100vw"
          className={cn(
            'absolute inset-0 object-cover object-center',
            i === index ? 'z-10 opacity-100' : 'z-0 opacity-0',
            // Soft blur applied to the background layer only; slight scale compensates
            // blurred edges so no empty areas are exposed.
            `blur-${BLUR_AMOUNT} scale-${SCALE_AMOUNT}`,
            reducedMotion
              ? 'transition-opacity duration-300'
              : 'transition-opacity duration-1000 ease-in-out',
          )}
          priority={i === 0}
          decoding="async"
        />
      ))}
      <div className="absolute bottom-4 left-1/2 z-40 flex -translate-x-1/2 gap-1.5">
        {HERO_IMAGES.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Slide ${i + 1}`}
            aria-current={i === index ? 'true' : undefined}
            onClick={() => {
              stop();
              setIndex(i);
              if (!reducedMotion) start();
            }}
            className={cn(
              'relative flex h-2 w-2 items-center justify-center rounded-full border border-white/40 bg-white/20 p-1 transition-all hover:bg-white/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
              i === index ? 'bg-white/70' : '',
            )}
          >
            <span className="sr-only">{i === index ? 'Active slide' : ''}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
