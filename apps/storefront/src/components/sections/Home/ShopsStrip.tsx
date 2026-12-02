import Link from 'next/link';

import { Picture } from '@/components/atoms/Picture/Picture';
import { listSellers } from '@/lib/data/seller';

const firstSentence = (text?: string | null) => {
  if (!text) return '';
  const m = text.match(/^.*?[.!?](\s|$)/);
  return (m ? m[0] : text).trim();
};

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
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-4">
        {shops.map((s) => (
          <li key={s.id}>
            <Link
              href={`/${locale}/sellers/${s.handle}`}
              prefetch={false}
              className="flex h-full items-start gap-4 border border-line p-4 hover:border-ink"
              data-testid="shop-card"
            >
              {s.logo ? (
                <Picture src={s.logo} alt="" ratio="1 / 1" sizes="56px" className="w-14 flex-none" />
              ) : (
                <span
                  className="flex h-14 w-14 flex-none items-center justify-center bg-mist font-display text-[24px] text-ink"
                  aria-hidden="true"
                >
                  {s.name.charAt(0)}
                </span>
              )}
              <span className="min-w-0">
                <span className="block text-[15px] font-medium">{s.name}</span>
                <span className="mt-1 line-clamp-2 block text-[13px] leading-5 text-soft">
                  {firstSentence(s.description)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
