import { Suspense } from 'react';

import type { Metadata } from 'next';

import { departmentLinks } from '@/components/sections/CategoryPage/CategoryPage';
import { ShopCard } from '@/components/organisms/ShopCard/ShopCard';
import { Breadcrumb, CountedTitle, Listing, ListingFallback, PlainTitle } from '@/components/sections/Listing/Listing';
import { matchingShopIds } from '@/lib/data/listing';
import { listSellers } from '@/lib/data/seller';
import { listRegions } from '@/lib/data/regions';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { buildHreflangAlternates, getStorefrontLocales } from '@/lib/helpers/hreflang';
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
  let locales: string[] = [];
  try {
    locales = getStorefrontLocales(await listRegions());
  } catch {
    locales = [locale];
  }
  const { canonical, languages } = buildHreflangAlternates({ baseUrl: getBaseUrl(), path: '/categories', locale, locales });
  const title = q ? `Search results for “${q}”` : 'All products';
  const description = q ? `Products and shops matching “${q}” on ${SITE_NAME}.` : `Browse everything on ${SITE_NAME}.`;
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
  const scope = { countryCode: locale, query };
  const title = query ? `Results for “${query}”` : 'All products';
  const branch = await departmentLinks();
  const shopIds = query ? await matchingShopIds(query) : [];
  const shops = shopIds.length ? (await listSellers()).filter((s) => shopIds.includes(s.id)) : [];

  return (
    <>
      <Breadcrumb locale={locale} items={[{ label: 'Home', path: '' }, { label: query ? 'Search' : 'All products' }]} />
      <div className="mb-6">
        <Suspense fallback={<PlainTitle title={title} />}>
          <CountedTitle scope={scope} searchParams={searchParams} title={title} />
        </Suspense>
      </div>
      {shops.length ? (
        <section aria-labelledby="search-shops" className="mb-8" data-testid="search-shops">
          <h2 id="search-shops" className="heading-md mb-4">
            Shops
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
        branchTitle="Departments"
        emptyHint={query ? 'Check the spelling, try a shorter search, or browse a department.' : undefined}
      />
    </>
  );
}
