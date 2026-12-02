import Link from 'next/link';

import { ShopCard } from '@/components/organisms/ShopCard/ShopCard';
import { listSellers } from '@/lib/data/seller';

/** Strip of shop cards (logo or initial, name, one line) linking to each shop's page. */
export async function ShopsStrip({
  heading,
  viewAll,
  locale
}: {
  heading: string;
  viewAll: { label: string; href: string };
  locale: string;
}) {
  const shops = await listSellers(12);
  if (!shops.length) return null;
  return (
    <section className="wrap section" aria-labelledby="home-shops" data-testid="shops-strip">
      <div className="mb-5 flex items-baseline gap-5 md:mb-6">
        <h2 id="home-shops" className="heading-md">
          {heading}
        </h2>
        <Link href={`/${locale}${viewAll.href}`} prefetch={false} className="text-[14px] underline underline-offset-4 hover:text-focus">
          {viewAll.label}
        </Link>
      </div>
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {shops.map((s) => (
          <li key={s.id}>
            <ShopCard shop={s} locale={locale} />
          </li>
        ))}
      </ul>
    </section>
  );
}
