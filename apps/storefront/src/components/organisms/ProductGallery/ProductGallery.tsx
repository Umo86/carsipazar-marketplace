'use client';

import { KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';

import { Picture } from '@/components/atoms/Picture/Picture';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { cn } from '@/lib/utils';

type GalleryImage = { id?: string; url: string };

/**
 * Product gallery. Desktop: a column of thumbnails beside one 3:4 main picture
 * (arrow keys change picture while the picture has focus). Mobile: a swipeable row
 * (native scroll-snap) with dots. No library.
 */
export const ProductGallery = ({ images, title }: { images: GalleryImage[] | null | undefined; title: string }) => {
  const { t } = useT();
  const list = (images ?? []).filter((image) => image?.url);
  const [index, setIndex] = useState(0);
  const [slide, setSlide] = useState(0);
  const track = useRef<HTMLUListElement>(null);

  const total = list.length;

  const onTrackScroll = useCallback(() => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    setSlide(Math.round(el.scrollLeft / el.clientWidth));
  }, []);

  useEffect(() => {
    const el = track.current;
    el?.addEventListener('scroll', onTrackScroll, { passive: true });
    return () => el?.removeEventListener('scroll', onTrackScroll);
  }, [onTrackScroll]);

  if (!total) {
    return (
      <div data-testid="product-gallery">
        <Picture alt="" ratio="3 / 4" sizes="(min-width: 1024px) 45vw, 100vw" />
      </div>
    );
  }

  const go = (next: number) => setIndex((next + total) % total);
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(index + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      go(index - 1);
    }
  };

  const goSlide = (i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <div data-testid="product-gallery" className="md:flex md:gap-4">
      {/* Desktop thumbnails */}
      {total > 1 ? (
        <ul className="hidden w-[72px] shrink-0 flex-col gap-3 md:flex" aria-label={t('gallery.pictures')} data-testid="gallery-thumbs">
          {list.map((image, i) => (
            <li key={image.url}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={t('gallery.show', { n: i + 1, total })}
                aria-current={i === index ? 'true' : undefined}
                className={cn('block w-full border', i === index ? 'border-ink' : 'border-transparent hover:border-line-strong')}
                data-testid="gallery-thumb"
              >
                <Picture src={image.url} alt="" ratio="3 / 4" sizes="72px" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {/* Desktop main picture */}
      <div
        className="relative hidden min-w-0 flex-1 md:block"
        tabIndex={0}
        role="group"
        aria-roledescription={t('carousel.role')}
        aria-label={t('gallery.pictureOf', { title, n: index + 1, total })}
        onKeyDown={onKey}
        data-testid="gallery-main"
      >
        <Picture src={list[index].url} alt={t('gallery.picture', { title, n: index + 1 })} ratio="3 / 4" sizes="(min-width: 1024px) 45vw, 55vw" />
      </div>

      {/* Mobile swipe row */}
      <div className="md:hidden">
        <ul
          ref={track}
          tabIndex={0}
          aria-label={t('gallery.pictureList', { title })}
          className="scrollbar-hide -mx-4 flex snap-x snap-mandatory overflow-x-auto"
          data-testid="gallery-track"
        >
          {list.map((image, i) => (
            <li key={image.url} className="w-full shrink-0 snap-center">
              <Picture src={image.url} alt={t('gallery.picture', { title, n: i + 1 })} ratio="3 / 4" sizes="100vw" priority={i === 0} />
            </li>
          ))}
        </ul>
        {total > 1 ? (
          <div className="mt-3 flex justify-center gap-1" data-testid="gallery-dots">
            {list.map((image, i) => (
              <button
                key={image.url}
                type="button"
                aria-label={t('gallery.go', { n: i + 1, total })}
                aria-current={i === slide ? 'true' : undefined}
                onClick={() => goSlide(i)}
                className="flex h-8 w-6 items-center justify-center"
              >
                <span className={cn('block h-2 w-2 rounded-full border border-ink', i === slide ? 'bg-ink' : 'bg-paper')} />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
};
