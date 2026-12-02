import { Suspense } from 'react';

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Breadcrumb, CountedTitle, Listing, ListingFallback, PlainTitle } from '@/components/sections/Listing/Listing';
import { getCollectionByHandle } from '@/lib/data/collections';
import { SITE_NAME } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ handle: string; locale: string }> }): Promise<Metadata> {
  const { handle } = await params;
  const collection = await getCollectionByHandle(handle);
  if (!collection) return {};
  return {
    title: collection.title,
    description: `${collection.title} on ${SITE_NAME}.`,
    robots: { index: true, follow: true }
  };
}

export default function CollectionPage({ params, searchParams }: PageProps<'/[locale]/collections/[handle]'>) {
  return (
    <main className="wrap py-6 md:py-8">
      <Suspense fallback={<ListingFallback />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ params, searchParams }: Pick<PageProps<'/[locale]/collections/[handle]'>, 'params' | 'searchParams'>) {
  const { handle, locale } = await params;
  const collection = await getCollectionByHandle(handle);
  if (!collection) notFound();
  const scope = { countryCode: locale, collectionId: collection.id };
  return (
    <>
      <Breadcrumb locale={locale} items={[{ label: 'Home', path: '' }, { label: collection.title }]} />
      <div className="mb-6">
        <Suspense fallback={<PlainTitle title={collection.title} />}>
          <CountedTitle scope={scope} searchParams={searchParams} title={collection.title} />
        </Suspense>
      </div>
      <Listing scope={scope} searchParams={searchParams} locale={locale} path={`/collections/${handle}`} />
    </>
  );
}
