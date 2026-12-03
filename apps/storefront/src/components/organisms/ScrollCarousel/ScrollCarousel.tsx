'use client';

import Link from 'next/link';
import { Children, useCallback, useEffect, useRef, useState } from 'react';

import { useT } from '@/components/providers/Locale/LocaleProvider';
import { ArrowLeftIcon, ArrowRightIcon } from '@/icons';

type Props = {
  heading: string;
  /** Optional "View all" link shown beside the heading. */
  viewAll?: { label: string; href: string };
  children: React.ReactNode;
  'data-testid'?: string;
};

/**
 * One reusable carousel: native horizontal scroll with scroll-snap, previous and next
 * buttons, no library. Shows 2.2 items on mobile, 3.2 on tablet and 4.5 on desktop.
 * Every item is a normal link or control, so Tab moves through it and scrolls it into view.
 */
export function ScrollCarousel({ heading, viewAll, children, 'data-testid': testId }: Props) {
  const { t } = useT();
  const listRef = useRef<HTMLUListElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const update = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, [update]);

  const scrollBy = (direction: 1 | -1) => {
    const el = listRef.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: reduce ? 'auto' : 'smooth' });
  };

  const items = Children.toArray(children);
  if (!items.length) return null;

  return (
    <section
      className="wrap section"
      aria-roledescription={t('carousel.role')}
      aria-label={heading}
      data-testid={testId ?? 'carousel'}
    >
      <div className="mb-5 flex items-end justify-between gap-4 md:mb-6">
        <div className="flex items-baseline gap-5">
          <h2 className="heading-md">{heading}</h2>
          {viewAll && (
            <Link href={viewAll.href} prefetch={false} className="text-[14px] underline underline-offset-4 hover:text-focus">
              {viewAll.label}
            </Link>
          )}
        </div>
        <div className="hidden gap-2 md:flex">
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            disabled={!canPrev}
            aria-label={t('carousel.prev', { heading })}
            className="flex h-11 w-11 items-center justify-center border border-ink bg-paper disabled:border-line disabled:opacity-40"
            data-testid="carousel-prev"
          >
            <ArrowLeftIcon size={20} />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            disabled={!canNext}
            aria-label={t('carousel.next', { heading })}
            className="flex h-11 w-11 items-center justify-center border border-ink bg-paper disabled:border-line disabled:opacity-40"
            data-testid="carousel-next"
          >
            <ArrowRightIcon size={20} />
          </button>
        </div>
      </div>
      <ul
        ref={listRef}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 md:-mx-6 md:scroll-px-6 md:gap-6 md:px-6 lg:-mx-10 lg:scroll-px-10 lg:px-10"
        data-testid="carousel-track"
      >
        {items.map((item, i) => (
          <li
            key={i}
            className="w-[calc((100%-32px)/2.2)] flex-none snap-start md:w-[calc((100%-72px)/3.2)] lg:w-[calc((100%-96px)/4.5)]"
          >
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
