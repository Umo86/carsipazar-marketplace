import Link from 'next/link';

import { Logo } from '@/components/atoms/Logo/Logo';
import { LanguageSwitch } from '@/components/molecules/LanguageSwitch/LanguageSwitch';
import { getNavTreeWithCounts } from '@/lib/data/category-counts';
import { localizeNav } from '@/lib/i18n/catalogue';
import { getMessages } from '@/lib/i18n/server';
import { SITE_NAME, VENDOR_URL } from '@/lib/site';

async function getYear() {
  'use cache';
  return new Date().getFullYear();
}

export async function Footer({ locale }: { locale: string }) {
  const { t } = getMessages(locale);
  const [rawTree, year] = await Promise.all([getNavTreeWithCounts(), getYear()]);
  const tree = localizeNav(rawTree, locale);
  const to = (path: string) => `/${locale}${path}`;

  const columns: { key: string; title: string; links: { label: string; href: string; external?: boolean }[] }[] = [
    {
      key: 'help', title: t('footer.help'),
      links: [
        { label: t('footer.helpCentre'), href: to('/help') },
        { label: t('footer.delivery'), href: to('/help/delivery') },
        { label: t('footer.returns'), href: to('/help/returns') },
        { label: t('footer.contact'), href: to('/contact') }
      ]
    },
    {
      key: 'shopping', title: t('footer.shopping'),
      links: [
        { label: t('footer.howItWorks', { site: SITE_NAME }), href: to('/help/how-it-works') },
        { label: t('nav.shops'), href: to('/sellers') },
        { label: t('nav.sale'), href: to('/sale') },
        { label: t('footer.terms'), href: to('/legal/terms') },
        { label: t('footer.privacy'), href: to('/legal/privacy') },
        { label: t('footer.cookies'), href: to('/legal/cookies') }
      ]
    },
    {
      key: 'departments', title: t('footer.departments'),
      links: tree.map((d) => ({ label: d.name, href: to(`/categories/${d.handle}`) }))
    },
    {
      key: 'sell', title: t('footer.sell'),
      links: [
        { label: t('footer.sellOn', { site: SITE_NAME }), href: VENDOR_URL, external: true },
        { label: t('footer.sellerSignIn'), href: VENDOR_URL, external: true }
      ]
    }
  ];

  return (
    <footer className="bg-mist text-ink" data-testid="footer">
      <div className="wrap grid grid-cols-2 gap-x-6 gap-y-10 py-12 md:grid-cols-4 lg:py-16">
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className={col.key === 'departments' ? 'col-span-2 md:col-span-1 lg:col-span-1' : ''}>
            <h2 className="mb-4 text-[15px] font-semibold">{col.title}</h2>
            <ul className={col.key === 'departments' ? 'columns-2 gap-8 text-[14px] md:columns-1 lg:columns-2 md:[&>li]:mb-2.5' : 'text-[14px] md:space-y-2.5'}>
              {col.links.map((l) => (
                <li key={l.label}>
                  {l.external ? (
                    <a href={l.href} className="inline-block py-3 hover:underline md:py-0.5">
                      {l.label}
                    </a>
                  ) : (
                    <Link href={l.href} prefetch={false} className="inline-block py-3 hover:underline md:py-0.5">
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line-strong">
        <div className="wrap flex flex-col gap-2 py-6 sm:flex-row sm:items-center sm:justify-between">
          <Logo className="ml-4 self-start text-[20px] sm:ml-5" />
          <LanguageSwitch testId="language-switch-footer" />
          <p className="text-[13px] text-soft" data-testid="footer-copyright">
            © {year} {SITE_NAME}
          </p>
        </div>
      </div>
    </footer>
  );
}
