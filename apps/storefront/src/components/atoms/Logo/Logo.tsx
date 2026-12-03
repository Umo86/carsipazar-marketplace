import { cn } from '@/lib/utils';

/**
 * The CarsiPazar logo: a red price tag with a real eyelet hole, the name in white capitals and a thin string
 * curling away from the hole. HTML, CSS and one inline SVG, so it is sharp at any size; everything is in em, so the
 * font-size on `className` is the size control (header 24px on desktop, 18px on mobile, footer 20px).
 *
 * - The letters are written out (not text-transform: with lang="tr" that would turn I into a dotted capital).
 * - The hole is a radial mask on the tag's own background layer, so it shows whatever is behind the logo.
 * - The string is absolutely positioned and overhangs the tag by 0.9em to the left and 0.4em above; it takes no
 *   space, ignores the pointer and is hidden from assistive technology. `tone="dark"` turns it white for dark grounds.
 * The wordmark text keeps `data-testid="wordmark"`.
 */
export function Logo({ className, tone = 'light' }: { className?: string; tone?: 'light' | 'dark' }) {
  return (
    <span className={cn('cp-logo', tone === 'dark' && 'cp-logo--dark', className)}>
      <span className="cp-logo__tag" aria-hidden="true" />
      <span className="cp-logo__name" lang="tr" data-testid="wordmark">
        ÇARŞIPAZAR
      </span>
      <svg className="cp-logo__string" viewBox="0 0 150 130" aria-hidden="true" focusable="false">
        <path d="M141 120 C 100 122, 55 70, 10 8" fill="none" stroke="currentColor" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </span>
  );
}
