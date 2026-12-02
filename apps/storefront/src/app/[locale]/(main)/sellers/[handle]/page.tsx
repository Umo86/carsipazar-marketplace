import { Suspense } from 'react';

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Picture } from '@/components/atoms/Picture/Picture';
import { Chat } from '@/components/organisms/Chat/Chat';
import { Breadcrumb, CountedTitle, Listing, ListingFallback, PlainTitle } from '@/components/sections/Listing/Listing';
import { retrieveCustomer } from '@/lib/data/customer';
import { listRegions } from '@/lib/data/regions';
import { getSellerByHandle } from '@/lib/data/seller';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { buildHreflangAlternates, getStorefrontLocales } from '@/lib/helpers/hreflang';
import { initialsOf, plainText } from '@/lib/helpers/plain-text';
import { SITE_NAME } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ handle: string; locale: string }> }): Promise<Metadata> {
  const { handle, locale } = await params;
  const seller = await getSellerByHandle(handle);
  if (!seller) notFound();

  let locales: string[] = [];
  try {
    locales = getStorefrontLocales(await listRegions());
  } catch {
    locales = [locale];
  }
  const { canonical, languages } = buildHreflangAlternates({ baseUrl: getBaseUrl(), path: `/sellers/${handle}`, locale, locales });
  const description = plainText(seller.description).slice(0, 160) || `${seller.name} on ${SITE_NAME}.`;
  return {
    title: seller.name,
    description,
    robots: { index: true, follow: true },
    alternates: { canonical, languages },
    openGraph: { title: `${seller.name} | ${SITE_NAME}`, description, url: canonical, siteName: SITE_NAME, type: 'website' }
  };
}

export default function SellerPage(props: PageProps<'/[locale]/sellers/[handle]'>) {
  return (
    <main id="main-content">
      <Suspense fallback={<div className="wrap py-8"><ListingFallback /></div>}>
        <SellerContent {...props} />
      </Suspense>
    </main>
  );
}

async function SellerContent({ params, searchParams }: PageProps<'/[locale]/sellers/[handle]'>) {
  const { handle, locale } = await params;
  const [seller, user] = await Promise.all([getSellerByHandle(handle), retrieveCustomer()]);
  if (!seller) notFound();

  const scope = { countryCode: locale, sellerId: seller.id };
  const about = plainText(seller.description);

  return (
    <div data-testid="shop-page">
      {seller.banner ? (
        <>
          <Picture src={seller.banner} alt="" ratio="3 / 2" sizes="100vw" priority className="md:hidden" />
          <Picture src={seller.banner} alt="" ratio="16 / 4" sizes="100vw" priority className="hidden md:block" />
        </>
      ) : (
        <div className="h-24 bg-mist md:h-32" aria-hidden="true" />
      )}
      <div className="wrap py-6 md:py-8">
        <Breadcrumb locale={locale} items={[{ label: 'Home', path: '' }, { label: 'Shops', path: '/sellers' }, { label: seller.name }]} />
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden bg-mist" aria-hidden="true">
              {seller.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={seller.logo} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="font-display text-[22px]">{initialsOf(seller.name)}</span>
              )}
            </div>
            <div>
              <Suspense fallback={<PlainTitle title={seller.name} />}>
                <CountedTitle scope={scope} searchParams={searchParams} title={seller.name} />
              </Suspense>
              {about ? <p className="mt-2 max-w-2xl text-soft" data-testid="shop-description">{about}</p> : null}
            </div>
          </div>
          {user ? <Chat user={user} seller={seller} buttonClassNames="min-h-[44px]" /> : null}
        </div>
        <Listing
          scope={scope}
          searchParams={searchParams}
          locale={locale}
          path={`/sellers/${handle}`}
          emptyHint="This shop has nothing listed right now."
        />
      </div>
    </div>
  );
}
