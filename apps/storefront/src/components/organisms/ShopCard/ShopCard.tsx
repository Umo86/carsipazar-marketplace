import Link from 'next/link';

import { Picture } from '@/components/atoms/Picture/Picture';
import { localShopDescription } from '@/lib/i18n/local-text';
import { initialsOf, plainText } from '@/lib/helpers/plain-text';

type Shop = { id: string; name: string; handle: string; description?: string | null; metadata?: Record<string, unknown> | null; banner?: string | null };

/** The one shop card: banner photo (or initials on mist), name, two lines of description. Used on /sellers, home and search. */
export function ShopCard({
  shop,
  locale,
  as: Heading = 'h3',
  sizes = '(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 92vw'
}: {
  shop: Shop;
  locale: string;
  sizes?: string;
  as?: 'h2' | 'h3';
}) {
  const about = plainText(localShopDescription(shop, locale), locale);
  return (
    <Link href={`/${locale}/sellers/${shop.handle}`} prefetch={false} className="group block" data-testid="shop-card">
      {shop.banner ? (
        <Picture src={shop.banner} alt="" ratio="16 / 9" sizes={sizes} />
      ) : (
        <div className="flex aspect-[16/9] w-full items-center justify-center bg-mist" aria-hidden="true">
          <span className="font-display text-[44px] text-soft">{initialsOf(shop.name)}</span>
        </div>
      )}
      <Heading className="mt-3 text-[17px] font-medium leading-6 underline-offset-4 group-hover:underline">{shop.name}</Heading>
      {about ? <p className="line-clamp-2 text-[14px] text-soft">{about}</p> : null}
    </Link>
  );
}
