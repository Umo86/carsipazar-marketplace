import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { Picture } from '@/components/atoms/Picture/Picture';
import { Breadcrumb } from '@/components/sections/Listing/Listing';
import { listSellers } from '@/lib/data/seller';
import { initialsOf, plainText } from '@/lib/helpers/plain-text';
import { SITE_NAME } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Shops',
  description: `The independent shops selling on ${SITE_NAME}.`
};

export default function ShopsPage({ params }: PageProps<'/[locale]/sellers'>) {
  return (
    <main className="wrap py-6 md:py-8">
      <Suspense fallback={<div className="h-96 animate-pulse bg-mist" aria-busy="true" />}>
        <Shops params={params} />
      </Suspense>
    </main>
  );
}

async function Shops({ params }: Pick<PageProps<'/[locale]/sellers'>, 'params'>) {
  const { locale } = await params;
  const sellers = await listSellers();
  return (
    <>
      <Breadcrumb locale={locale} items={[{ label: 'Home', path: '' }, { label: 'Shops' }]} />
      <h1 className="heading-lg">Shops</h1>
      <p className="mt-2 max-w-xl text-soft">Every item on {SITE_NAME} is sold and sent by an independent shop. Pick a shop to see everything it sells.</p>
      {sellers.length ? (
        <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-testid="shops-grid">
          {sellers.map((seller) => {
            const about = plainText(seller.description);
            return (
              <li key={seller.id}>
                <Link href={`/${locale}/sellers/${seller.handle}`} className="group block" data-testid="shop-card">
                  {seller.banner ? (
                    <Picture src={seller.banner} alt="" ratio="16 / 9" sizes="(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 92vw" />
                  ) : (
                    <div className="flex aspect-[16/9] w-full items-center justify-center bg-mist" aria-hidden="true">
                      <span className="font-display text-[44px] text-soft">{initialsOf(seller.name)}</span>
                    </div>
                  )}
                  <h2 className="mt-3 text-[17px] font-medium leading-6 group-hover:underline underline-offset-4">{seller.name}</h2>
                  {about ? <p className="line-clamp-1 text-[14px] text-soft">{about}</p> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-10 text-soft" data-testid="shops-empty">There are no shops to show yet.</p>
      )}
    </>
  );
}
