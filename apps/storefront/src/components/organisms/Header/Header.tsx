import Link from 'next/link';
import { Suspense } from 'react';

import { Wordmark } from '@/components/atoms/Wordmark/Wordmark';
import { CartButton } from '@/components/cells/CartButton/CartButton';
import CountrySelector from '@/components/molecules/CountrySelector/CountrySelector';
import { CartIcon } from '@/icons';
import { getNavTreeWithCounts } from '@/lib/data/category-counts';
import { listRegions } from '@/lib/data/regions';
import { LanguageSwitch } from '@/components/molecules/LanguageSwitch/LanguageSwitch';
import { localizeNav } from '@/lib/i18n/catalogue';
import { getMessages } from '@/lib/i18n/server';
import { VENDOR_URL } from '@/lib/site';

import { HeaderAccount, HeaderAccountFallback } from './HeaderAccount';
import { HeaderSearch } from './HeaderSearch';
import { MegaMenu } from './MegaMenu';
import { MenuButton } from './MenuButton';
import { SkipLink } from './SkipLink';
import { SiteNav } from './SiteNav';

/**
 * Site header: utility strip (scrolls away), then a sticky block with the main row
 * (menu button, wordmark, search, account, bag) and the department bar.
 * Departments come live from the category tree (see getNavTree).
 */
export const Header = async ({ locale }: { locale: string }) => {
  const { t } = getMessages(locale);
  const [regions, rawTree] = await Promise.all([listRegions(), getNavTreeWithCounts()]);
  const tree = localizeNav(rawTree, locale);
  const countryCount = regions.reduce((n, r) => n + (r.countries?.length ?? 0), 0);

  return (
    <>
      <SkipLink />
      <div className="bg-mist text-[13px] leading-5 text-ink" data-testid="header-top">
        <div className="wrap flex min-h-11 items-center md:min-h-9 justify-between gap-4">
          <p className="hidden sm:block">{t('header.tagline')}</p>
          <div className="ml-auto flex items-center gap-5">
            <LanguageSwitch className="hidden md:inline-flex" testId="language-switch-top" />
            {countryCount > 1 && <CountrySelector regions={regions} />}
            <a href={VENDOR_URL} className="inline-flex min-h-[44px] items-center hover:underline md:min-h-0 md:py-2">
              {t('header.sell')}
            </a>
            <Link href={`/${locale}/help`} prefetch={false} className="inline-flex min-h-[44px] items-center hover:underline md:min-h-0 md:py-2">
              {t('header.help')}
            </Link>
          </div>
        </div>
      </div>
      <header
        id="site-header"
        data-testid="header"
        className="sticky top-0 z-40 border-b border-line bg-paper md:border-b-0"
      >
        <div className="wrap flex flex-wrap items-center gap-x-4 md:flex-nowrap md:gap-x-8">
          <div className="flex h-14 flex-none items-center gap-2 md:h-[72px]">
            <MenuButton />
            <Link
              href={`/${locale}`}
              className="flex h-11 items-center text-[22px] text-ink md:text-[26px]"
              aria-label={t('header.home')}
              data-testid="header-logo-link"
            >
              <Wordmark />
            </Link>
          </div>
          <div className="order-last mb-3 w-full md:order-none md:mb-0 md:max-w-[640px] md:flex-1">
            <HeaderSearch />
          </div>
          <div
            className="ml-auto flex h-14 items-center justify-end gap-1 md:ml-auto md:h-[72px]"
            data-testid="header-actions"
          >
            <Suspense fallback={<HeaderAccountFallback />}>
              <HeaderAccount />
            </Suspense>
            <Suspense
              fallback={
                <Link
                  href={`/${locale}/cart`}
                  aria-label={t('header.goToBag')}
                  className="flex h-11 w-11 items-center justify-center"
                >
                  <CartIcon size={22} />
                </Link>
              }
            >
              <CartButton />
            </Suspense>
          </div>
        </div>
        <div className="md:border-y md:border-line">
          <div className="wrap">
            <SiteNav
              footer={
                <>
                  <Link href={`/${locale}/user`}>{t('header.account')}</Link>
                  <Link href={`/${locale}/help`}>{t('header.help')}</Link>
                  <a href={VENDOR_URL}>{t('header.sell')}</a>
                  <LanguageSwitch testId="language-switch-drawer" />
                </>
              }
            >
              <MegaMenu tree={tree} locale={locale} />
            </SiteNav>
          </div>
        </div>
      </header>
    </>
  );
};
