import { Suspense } from 'react';

import type { Metadata } from 'next';

import { departmentLinks } from '@/components/sections/CategoryPage/CategoryPage';
import { ShopCard } from '@/components/organisms/ShopCard/ShopCard';
import { Breadcrumb, CountedTitle, Listing, ListingFallback, PlainTitle } from '@/components/sections/Listing/Listing';
import { matchingShopIds } from '@/lib/data/listing';
import { listSellers } from '@/lib/data/seller';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { buildHreflangAlternates } from '@/lib/helpers/hreflang';
import { countryOf } from '@/lib/i18n/locale';
import { getMessages } from '@/lib/i18n/server';
import { SITE_NAME } from '@/lib/site';

export async function generateMetadata({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { locale } = await params;
  const raw = await searchParams;
  const q = (Array.isArray(raw.query) ? raw.query[0] : raw.query)?.trim();
  const { t } = getMessages(locale);
  const { canonical, languages } = buildHreflangAlternates({ baseUrl: getBaseUrl(), path: '/categories', locale });
  const title = q ? t('search.metaTitle', { q }) : t('all.title');
  const description = q ? t('search.metaDesc', { q, site: SITE_NAME }) : t('all.metaDesc', { site: SITE_NAME });
  return {
    title,
    description,
    alternates: { canonical, languages },
    robots: { index: !q, follow: true },
    openGraph: { title: `${title} | ${SITE_NAME}`, description, url: canonical, siteName: SITE_NAME, type: 'website' }
  };
}

export default function AllProductsPage({ params, searchParams }: PageProps<'/[locale]/categories'>) {
  return (
    <main id="main-content" className="wrap py-6 md:py-8">
      <Suspense fallback={<ListingFallback />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ params, searchParams }: Pick<PageProps<'/[locale]/categories'>, 'params' | 'searchParams'>) {
  const { locale } = await params;
  const raw = await searchParams;
  const q = Array.isArray(raw.query) ? raw.query[0] : raw.query;
  const query = q?.trim() || undefined;
  const { t } = getMessages(locale);
  const scope = { countryCode: countryOf(locale), locale, query };
  const title = query ? t('search.resultsFor', { q: query }) : t('all.title');
  const branch = await departmentLinks(locale);
  const shopIds = query ? await matchingShopIds(query) : [];
  const shops = shopIds.length ? (await listSellers()).filter((s) => shopIds.includes(s.id)) : [];

  return (
    <>
      <Breadcrumb locale={locale} items={[{ label: t('crumb.home'), path: '' }, { label: query ? t('search.crumb') : t('all.title') }]} />
      <div className="mb-6">
        <Suspense fallback={<PlainTitle title={title} />}>
          <CountedTitle locale={locale} scope={scope} searchParams={searchParams} title={title} />
        </Suspense>
      </div>
      {shops.length ? (
        <section aria-labelledby="search-shops" className="mb-8" data-testid="search-shops">
          <h2 id="search-shops" className="heading-md mb-4">
            {t('nav.shops')}
          </h2>
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {shops.map((shop) => (
              <li key={shop.id}>
                <ShopCard shop={shop} locale={locale} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Listing
        scope={scope}
        searchParams={searchParams}
        locale={locale}
        path="/categories"
        branch={branch}
        branchTitle={t('nav.departments')}
        emptyHint={query ? t('search.emptyHint') : undefined}
      />
    </>
  );
}
