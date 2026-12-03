import { Suspense } from 'react';

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Picture } from '@/components/atoms/Picture/Picture';
import { Chat } from '@/components/organisms/Chat/Chat';
import { Breadcrumb, CountedTitle, Listing, ListingFallback, PlainTitle } from '@/components/sections/Listing/Listing';
import { retrieveCustomer } from '@/lib/data/customer';
import { getSellerByHandle } from '@/lib/data/seller';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { buildHreflangAlternates } from '@/lib/helpers/hreflang';
import { countryOf } from '@/lib/i18n/locale';
import { getMessages } from '@/lib/i18n/server';
import { initialsOf, plainText } from '@/lib/helpers/plain-text';
import { localShopDescription } from '@/lib/i18n/local-text';
import { SITE_NAME } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ handle: string; locale: string }> }): Promise<Metadata> {
  const { handle, locale } = await params;
  const seller = await getSellerByHandle(handle);
  if (!seller) notFound();

  const { t } = getMessages(locale);
  const { canonical, languages } = buildHreflangAlternates({ baseUrl: getBaseUrl(), path: `/sellers/${handle}`, locale });
  const description = plainText(localShopDescription(seller as never, locale), locale).slice(0, 160) || t('shop.metaDesc', { name: seller.name, site: SITE_NAME });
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

  const { t } = getMessages(locale);
  const scope = { countryCode: countryOf(locale), locale, sellerId: seller.id };
  const about = plainText(localShopDescription(seller as never, locale), locale);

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
        <Breadcrumb locale={locale} items={[{ label: t('crumb.home'), path: '' }, { label: t('nav.shops'), path: '/sellers' }, { label: seller.name }]} />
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
                <CountedTitle locale={locale} scope={scope} searchParams={searchParams} title={seller.name} />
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
          emptyHint={t('shop.emptyHint')}
        />
      </div>
    </div>
  );
}
