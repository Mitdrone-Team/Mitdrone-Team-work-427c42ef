'use client';

import { cn } from '@mitdrone/ui';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Supplied hero background photographs (public/hero image section/). */
const HERO_IMAGES = [
  '/hero%20image%20section/cemrecan-yurtman-LQiGGt3Bt1Q-unsplash.jpg',
  '/hero%20image%20section/david-henrichs-72AYEEBJpz4-unsplash.jpg',
  '/hero%20image%20section/dose-media-DiTiYQx0mh4-unsplash.jpg',
  '/hero%20image%20section/jonathan-lampel-L9wrEGJjRdo-unsplash.jpg',
  '/hero%20image%20section/shalom-de-leon--Pk61BMz-sY-unsplash.jpg',
  '/hero%20image%20section/tymek-niciak-WnEWPncYguE-unsplash.jpg',
] as const;

const ROTATION_MS = 4000;

/**
 * Full-bleed background slideshow for the marketplace hero. Rendered behind
 * the hero copy (absolute inset-0); the parent section supplies the dark
 * brand overlay for text contrast. Decorative (aria-hidden): no controls,
 * respects prefers-reduced-motion, and pauses while the tab is hidden.
 */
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
      className={cn('absolute inset-0 h-full w-full select-none overflow-hidden', className)}
      aria-hidden="true"
    >
      {HERO_IMAGES.map((src, i) => (
        <Image
          key={src}
          src={src}
          alt=""
          fill
          sizes="100vw"
          priority={i === 0}
          decoding="async"
          className={cn(
            'absolute inset-0 object-cover object-center',
            i === index ? 'opacity-100' : 'opacity-0',
            reducedMotion
              ? 'transition-opacity duration-300'
              : 'transition-opacity duration-1000 ease-in-out',
          )}
        />
      ))}
    </div>
  );
}
