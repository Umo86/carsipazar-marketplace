import { Suspense } from 'react';

import type { Metadata } from 'next';

import { departmentLinks } from '@/components/sections/CategoryPage/CategoryPage';
import { Breadcrumb, CountedTitle, Listing, ListingFallback, PlainTitle } from '@/components/sections/Listing/Listing';
import { SITE_NAME } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Sale',
  description: `Reduced prices from independent shops on ${SITE_NAME}.`
};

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
  const scope = { countryCode: locale, onlySale: true };
  const branch = await departmentLinks();
  return (
    <>
      <Breadcrumb locale={locale} items={[{ label: 'Home', path: '' }, { label: 'Sale' }]} />
      <div className="mb-6">
        <Suspense fallback={<PlainTitle title="Sale" />}>
          <CountedTitle scope={scope} searchParams={searchParams} title="Sale" />
        </Suspense>
      </div>
      <Listing
        scope={scope}
        searchParams={searchParams}
        locale={locale}
        path="/sale"
        branch={branch}
        branchTitle="Departments"
        emptyHint="There are no reduced prices right now. Have a look at the departments instead."
      />
    </>
  );
}
