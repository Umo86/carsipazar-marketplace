import type { Metadata } from 'next';
import Script from 'next/script';

import { DepartmentTiles } from '@/components/sections/Home/DepartmentTiles';
import { HomeHero } from '@/components/sections/Home/HomeHero';
import { PromoCard } from '@/components/sections/Home/PromoCard';
import { ProductRow } from '@/components/sections/Home/ProductRows';
import { RecentlyViewed } from '@/components/sections/Home/RecentlyViewed';
import { ShopsStrip } from '@/components/sections/Home/ShopsStrip';
import { homeFor } from '@/data/home.tr';
import { localizeNav } from '@/lib/i18n/catalogue';
import { getNavTreeWithCounts } from '@/lib/data/category-counts';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { buildHreflangAlternates, toHreflang } from '@/lib/helpers/hreflang';
import { getMessages } from '@/lib/i18n/server';
import imageLoader from '@/lib/image-loader';
import { SITE_NAME } from '@/lib/site';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const baseUrl = getBaseUrl();
  const { canonical, languages } = buildHreflangAlternates({ baseUrl, path: '', locale });
  const { title, description } = homeFor(locale).meta;
  const ogImage = `${baseUrl}/og.png`;

  return {
    title: { absolute: title },
    description,
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-video-preview': -1, 'max-snippet': -1 }
    },
    alternates: { canonical, languages },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      type: 'website',
      images: [{ url: ogImage, width: 1200, height: 630, alt: SITE_NAME }]
    },
    twitter: { card: 'summary_large_image', title, description, images: [ogImage] }
  };
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const baseUrl = getBaseUrl();
  const home = homeFor(locale);
  const { t } = getMessages(locale);
  const tree = localizeNav(await getNavTreeWithCounts(), locale);
  const to = (path: string) => `/${locale}${path}`;
  const posterSrcSet = [640, 1080, 1600, 2400]
    .map((w) => `${imageLoader({ src: home.hero.poster.src, width: w })} ${w}w`)
    .join(', ');

  return (
    <main id="main-content" className="text-ink">
      {/* The hero poster is the largest image on the page: fetch it early. */}
      <link
        rel="preload"
        as="image"
        href={imageLoader({ src: home.hero.poster.src, width: 1600 })}
        imageSrcSet={posterSrcSet}
        imageSizes="100vw"
        fetchPriority="high"
      />
      <Script
        id="ld-org"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: SITE_NAME,
            url: `${baseUrl}/${locale}`,
            logo: `${baseUrl}/icon.svg`
          })
        }}
      />
      <Script
        id="ld-website"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: SITE_NAME,
            url: `${baseUrl}/${locale}`,
            inLanguage: toHreflang(locale)
          })
        }}
      />

      <HomeHero hero={home.hero} href={to(home.hero.cta.href)} />

      <section className="wrap section" aria-label={t('home.collections')}>
        <div className="grid gap-4 md:grid-cols-2 md:gap-6">
          {home.promos.map((promo) => (
            <PromoCard
              key={promo.heading}
              promo={promo}
              href={to(promo.cta.href)}
              ratio="4 / 3"
              eager
              sizes="(min-width: 1440px) 680px, (min-width: 768px) 46vw, 92vw"
            />
          ))}
        </div>
      </section>

      <DepartmentTiles
        heading={home.departments.heading}
        tree={tree}
        shopsTile={home.departments.shopsTile}
        locale={locale}
      />

      <ProductRow locale={locale} heading={home.newIn.heading} viewAll={home.newIn.viewAll} />

      <section className="py-6 lg:py-9" aria-label={t('home.featuredJewellery')}>
        <PromoCard
          promo={home.editorial}
          line={home.editorial.line}
          href={to(home.editorial.cta.href)}
          ratio={null}
          pictureClassName="aspect-[4/5] md:aspect-[16/7]"
          sizes="100vw"
          bleed
        />
      </section>

      {home.departmentCarousels.map((row) => (
        <ProductRow
          key={row.department}
          locale={locale}
          heading={row.heading}
          viewAll={row.viewAll}
          department={tree.find((d) => d.handle === row.department)}
        />
      ))}

      <ShopsStrip heading={home.shops.heading} viewAll={home.shops.viewAll} locale={locale} />

      <RecentlyViewed heading={home.recentlyViewed.heading} />
    </main>
  );
}
