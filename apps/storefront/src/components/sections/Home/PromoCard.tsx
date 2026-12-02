import Link from 'next/link';

import { Picture } from '@/components/atoms/Picture/Picture';
import type { PromoBanner } from '@/data/home';

/** Photo with heading and one button; the whole card is the button's link. */
export function PromoCard({
  promo,
  href,
  ratio,
  pictureClassName,
  sizes,
  line,
  priority = false,
  eager = false,
  bleed = false
}: {
  promo: PromoBanner;
  href: string;
  ratio: string | null;
  /** Used with ratio={null}: an aspect-ratio class, e.g. "aspect-[4/5] md:aspect-[16/7]". */
  pictureClassName?: string;
  sizes: string;
  line?: string;
  priority?: boolean;
  /** Load at once (the two banners just below the first screen). */
  eager?: boolean;
  /** Full-width banner: keep the text on the page gutter. */
  bleed?: boolean;
}) {
  return (
    <div className="relative" data-testid="promo-card">
      <Picture
        src={promo.photo.src}
        alt={promo.photo.alt}
        ratio={ratio}
        className={pictureClassName}
        sizes={sizes}
        position={promo.photo.position}
        priority={priority}
        eager={eager}
      />
      <div className="absolute inset-0 flex flex-col justify-end bg-ink/[0.55] text-paper">
        <div className={bleed ? 'wrap pb-8 md:pb-12' : 'p-5 md:p-8'}>
          <h2 className="display-sm max-w-[18ch]">{promo.heading}</h2>
          {line && <p className="mt-2 max-w-[44ch] text-[15px]">{line}</p>}
          <Link href={href} prefetch={false} className="btn btn-light mt-4 after:absolute after:inset-0">
            {promo.cta.label}
          </Link>
        </div>
      </div>
    </div>
  );
}
