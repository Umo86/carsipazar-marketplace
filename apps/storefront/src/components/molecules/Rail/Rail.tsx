'use client';

import { Children, ReactNode, useCallback, useEffect, useRef, useState } from 'react';

import { useT } from '@/components/providers/Locale/LocaleProvider';
import { cn } from '@/lib/utils';

/**
 * A row that scrolls sideways with scroll-snap and previous / next buttons. No library.
 * Each child becomes one slide; `slideClassName` sets how wide a slide is.
 */
export function Rail({
  label,
  children,
  slideClassName = 'w-[44%] sm:w-[30%] lg:w-[22%]',
  className
}: {
  label: string;
  children: ReactNode;
  slideClassName?: string;
  className?: string;
}) {
  const track = useRef<HTMLUListElement>(null);
  const { t } = useT();
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) return;
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  const scrollBy = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  const btn =
    'absolute top-[32%] z-10 hidden h-11 w-11 items-center justify-center border border-line-strong bg-paper text-[20px] leading-none hover:border-ink disabled:hidden md:flex';

  return (
    <div className={cn('relative', className)} role="group" aria-roledescription={t('carousel.role')} aria-label={label} data-testid="rail">
      <button type="button" className={cn(btn, '-left-5')} onClick={() => scrollBy(-1)} disabled={!canPrev} aria-label={t('carousel.prev', { heading: label })} data-testid="rail-prev">
        <span aria-hidden="true">&lsaquo;</span>
      </button>
      <ul
        ref={track}
        className="scrollbar-hide -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 md:-mx-6 md:gap-6 md:px-6 lg:mx-0 lg:px-0 motion-reduce:scroll-auto"
      >
        {Children.toArray(children).map((child, index) => (
          <li key={index} className={cn('shrink-0 snap-start', slideClassName)}>
            {child}
          </li>
        ))}
      </ul>
      <button type="button" className={cn(btn, '-right-5')} onClick={() => scrollBy(1)} disabled={!canNext} aria-label={t('carousel.next', { heading: label })} data-testid="rail-next">
        <span aria-hidden="true">&rsaquo;</span>
      </button>
    </div>
  );
}
