import { Suspense } from 'react';

import type { Metadata } from 'next';

import { countryOf } from '@/lib/i18n/locale';
import { getMessages } from '@/lib/i18n/server';
import { pageMetadata } from '@/lib/i18n/meta';

import { departmentLinks } from '@/components/sections/CategoryPage/CategoryPage';
import { Breadcrumb, CountedTitle, Listing, ListingFallback, PlainTitle } from '@/components/sections/Listing/Listing';
import { SITE_NAME } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const base = await pageMetadata(params, { title: 'nav.sale', path: '/sale' });
  const { locale } = await params;
  return { ...base, description: getMessages(locale).t('sale.metaDesc', { site: SITE_NAME }) };
}

export default function SalePage({ params, searchParams }: PageProps<'/[locale]/sale'>) {
  return (
    <main id="main-content" className="wrap py-6 md:py-8">
      <Suspense fallback={<ListingFallback />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ params, searchParams }: Pick<PageProps<'/[locale]/sale'>, 'params' | 'searchParams'>) {
  const { locale } = await params;
  // The store API cannot filter by "on sale", so the listing reads the whole catalogue and keeps
  // the products whose price is below their original price (see lib/data/listing.ts).
  const { t } = getMessages(locale);
  const scope = { countryCode: countryOf(locale), locale, onlySale: true };
  const branch = await departmentLinks(locale);
  return (
    <>
      <Breadcrumb locale={locale} items={[{ label: t('crumb.home'), path: '' }, { label: t('nav.sale') }]} />
      <div className="mb-6">
        <Suspense fallback={<PlainTitle title={t('nav.sale')} />}>
          <CountedTitle locale={locale} scope={scope} searchParams={searchParams} title={t('nav.sale')} />
        </Suspense>
      </div>
      <Listing
        scope={scope}
        searchParams={searchParams}
        locale={locale}
        path="/sale"
        branch={branch}
        branchTitle={t('nav.departments')}
        emptyHint={t('sale.emptyHint')}
      />
    </>
  );
}
