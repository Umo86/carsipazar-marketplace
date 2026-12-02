import { Suspense } from 'react';

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { CategoryPageContent } from '@/components/sections/CategoryPage/CategoryPage';
import { ListingFallback } from '@/components/sections/Listing/Listing';
import { categoryTitle, findCategory, getCategoryTree } from '@/lib/data/category-tree';
import { listRegions } from '@/lib/data/regions';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { buildHreflangAlternates, getStorefrontLocales } from '@/lib/helpers/hreflang';
import { SITE_NAME } from '@/lib/site';

export async function generateMetadata({
  params
}: {
  params: Promise<{ category: string; locale: string }>;
}): Promise<Metadata> {
  const { category: handle, locale } = await params;
  const tree = await getCategoryTree();
  const category = findCategory(tree, handle);
  // Unknown handle: a real 404, decided before the page streams.
  if (!category) notFound();

  let locales: string[] = [];
  try {
    locales = getStorefrontLocales(await listRegions());
  } catch {
    locales = [locale];
  }
  const { canonical, languages } = buildHreflangAlternates({
    baseUrl: getBaseUrl(),
    path: `/categories/${handle}`,
    locale,
    locales
  });
  const title = categoryTitle(tree, category);
  const description = `Shop ${title.toLowerCase()} from independent shops on ${SITE_NAME}.`;
  return {
    title,
    description,
    alternates: { canonical, languages },
    robots: { index: true, follow: true },
    openGraph: { title: `${title} | ${SITE_NAME}`, description, url: canonical, siteName: SITE_NAME, type: 'website' }
  };
}

export default function CategoryPage({ params, searchParams }: PageProps<'/[locale]/categories/[category]'>) {
  return (
    <main id="main-content">
      <Suspense
        fallback={
          <div className="wrap py-8" data-testid="category-page-loading">
            <ListingFallback />
          </div>
        }
      >
        <Resolved params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Resolved({
  params,
  searchParams
}: Pick<PageProps<'/[locale]/categories/[category]'>, 'params' | 'searchParams'>) {
  const { category, locale } = await params;
  return <CategoryPageContent handle={category} locale={locale} searchParams={searchParams} />;
}
