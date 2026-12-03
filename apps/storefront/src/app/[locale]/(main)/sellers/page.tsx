import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ShopCard } from '@/components/organisms/ShopCard/ShopCard';
import { Breadcrumb } from '@/components/sections/Listing/Listing';
import { listSellers } from '@/lib/data/seller';
import { pageMetadata } from '@/lib/i18n/meta';
import { getMessages } from '@/lib/i18n/server';
import { SITE_NAME } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const base = await pageMetadata(params, { title: 'nav.shops', path: '/sellers' });
  const { locale } = await params;
  return { ...base, description: getMessages(locale).t('shops.metaDesc', { site: SITE_NAME }) };
}

export default function ShopsPage({ params }: PageProps<'/[locale]/sellers'>) {
  return (
    <main id="main-content" className="wrap py-6 md:py-8">
      <Suspense fallback={<div className="h-96 animate-pulse bg-mist" aria-busy="true" />}>
        <Shops params={params} />
      </Suspense>
    </main>
  );
}

async function Shops({ params }: Pick<PageProps<'/[locale]/sellers'>, 'params'>) {
  const { locale } = await params;
  const { t } = getMessages(locale);
  const sellers = await listSellers();
  return (
    <>
      <Breadcrumb locale={locale} items={[{ label: t('crumb.home'), path: '' }, { label: t('nav.shops') }]} />
      <h1 className="heading-lg">{t('nav.shops')}</h1>
      <p className="mt-2 max-w-xl text-soft">{t('shops.intro', { site: SITE_NAME })}</p>
      {sellers.length ? (
        <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-testid="shops-grid">
          {sellers.map((seller) => (
            <li key={seller.id}>
              <ShopCard shop={seller} locale={locale} as="h2" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-10 text-soft" data-testid="shops-empty">{t('shops.empty')}</p>
      )}
    </>
  );
}
