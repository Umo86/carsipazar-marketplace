import Image from 'next/image';

import { cn } from '@/lib/utils';

type PictureProps = {
  src?: string | null;
  /** Describe the picture. Use an empty string only for purely decorative pictures. */
  alt: string;
  /** Required: tells the browser how wide the picture is at each breakpoint. */
  sizes: string;
  /** CSS aspect-ratio of the box, e.g. "3 / 4", "1 / 1", "16 / 7". Fixed so nothing shifts while loading.
   * Pass `null` to set no inline ratio and give an `aspect-*` class in `className` instead (for ratios that change by breakpoint). */
  ratio?: string | null;
  /** "cover" crops to fill the box (default), "contain" shows the whole picture. */
  fit?: 'cover' | 'contain';
  priority?: boolean;
  /** Load at once without the high-priority preload that `priority` adds (for pictures just below the first screen). */
  eager?: boolean;
  className?: string;
  imgClassName?: string;
  /** CSS object-position, e.g. "50% 30%". */
  position?: string;
  'data-testid'?: string;
};

/**
 * The one image component for the storefront: a fixed aspect-ratio box on a mist
 * background, a next/image that always has `sizes` and `alt`, and square corners.
 * With no `src` it renders just the empty mist box.
 */
export function Picture({
  src,
  alt,
  sizes,
  ratio = '1 / 1',
  fit = 'cover',
  priority = false,
  eager = false,
  className,
  imgClassName,
  position,
  'data-testid': testId
}: PictureProps) {
  return (
    <div
      className={cn('relative w-full overflow-hidden bg-mist', className)}
      style={ratio === null ? undefined : { aspectRatio: ratio }}
      data-testid={testId}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          loading={eager && !priority ? 'eager' : undefined}
          style={position ? { objectPosition: position } : undefined}
          className={cn(fit === 'cover' ? 'object-cover' : 'object-contain', imgClassName)}
        />
      ) : null}
    </div>
  );
}
