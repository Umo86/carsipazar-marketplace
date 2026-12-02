import Link from 'next/link';

import { Wordmark } from '@/components/atoms/Wordmark/Wordmark';
import { getNavTreeWithCounts } from '@/lib/data/category-counts';
import { SITE_NAME, VENDOR_URL } from '@/lib/site';

async function getYear() {
  'use cache';
  return new Date().getFullYear();
}

export async function Footer({ locale }: { locale: string }) {
  const [tree, year] = await Promise.all([getNavTreeWithCounts(), getYear()]);
  const to = (path: string) => `/${locale}${path}`;

  const columns: { title: string; links: { label: string; href: string; external?: boolean }[] }[] = [
    {
      title: 'Help',
      links: [
        { label: 'Help centre', href: to('/help') },
        { label: 'Delivery', href: to('/help/delivery') },
        { label: 'Returns and refunds', href: to('/help/returns') },
        { label: 'Contact us', href: to('/contact') }
      ]
    },
    {
      title: 'Shopping with us',
      links: [
        { label: `How ${SITE_NAME} works`, href: to('/help/how-it-works') },
        { label: 'Shops', href: to('/sellers') },
        { label: 'Sale', href: to('/sale') },
        { label: 'Terms', href: to('/legal/terms') },
        { label: 'Privacy', href: to('/legal/privacy') },
        { label: 'Cookies', href: to('/legal/cookies') }
      ]
    },
    {
      title: 'Departments',
      links: tree.map((d) => ({ label: d.name, href: to(`/categories/${d.handle}`) }))
    },
    {
      title: 'Sell',
      links: [
        { label: `Sell on ${SITE_NAME}`, href: VENDOR_URL, external: true },
        { label: 'Seller sign in', href: VENDOR_URL, external: true }
      ]
    }
  ];

  return (
    <footer className="bg-mist text-ink" data-testid="footer">
      <div className="wrap grid grid-cols-2 gap-x-6 gap-y-10 py-12 md:grid-cols-4 lg:py-16">
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className={col.title === 'Departments' ? 'col-span-2 md:col-span-1 lg:col-span-1' : ''}>
            <h2 className="mb-4 text-[15px] font-semibold">{col.title}</h2>
            <ul className={col.title === 'Departments' ? 'columns-2 gap-8 text-[14px] md:columns-1 lg:columns-2 md:[&>li]:mb-2.5' : 'text-[14px] md:space-y-2.5'}>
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
          <Wordmark className="text-[20px]" />
          <p className="text-[13px] text-soft" data-testid="footer-copyright">
            © {year} {SITE_NAME}
          </p>
        </div>
      </div>
    </footer>
  );
}
