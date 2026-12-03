import type { Metadata } from 'next';
import Link from 'next/link';

import { TextPage } from '@/components/sections/TextPage/TextPage';
import { trPages } from '@/content/pages.tr';
import { pageMetadata } from '@/lib/i18n/meta';

export const generateMetadata = ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> =>
  pageMetadata(params, { title: 'page.howItWorks', path: '/help/how-it-works' });

export default async function Page({ params }: PageProps<'/[locale]/help/how-it-works'>) {
  const { locale } = await params;
  if (locale === 'tr') return <TextPage locale={locale} {...trPages.howItWorks(locale)} />;
  return (
    <TextPage
      locale={locale}
      crumb={{ label: 'Help centre', path: '/help' }}
      title="How CarsiPazar works"
      intro={<p>CarsiPazar is a marketplace: one place to browse, one bag and one checkout, with items from many independent shops.</p>}
      sections={[
        {
          id: 'shops',
          title: 'Independent shops',
          body: (
            <p>
              Every item is sold and sent by the shop named on the product page, not by CarsiPazar. You can see the shop on each product and
              open its page from the <Link href={`/${locale}/sellers`}>shops list</Link>.
            </p>
          )
        },
        {
          id: 'bag',
          title: 'One bag, one checkout',
          body: (
            <p>
              You can put items from different shops in the same bag and check out once. At checkout you pick a delivery option for each
              shop. Because each shop sends its own items, they can arrive separately.
            </p>
          )
        },
        {
          id: 'contact',
          title: 'Who to contact',
          body: (
            <p>
              For questions about CarsiPazar itself, such as your account or the site, use <Link href={`/${locale}/contact`}>Contact us</Link>.
              For questions about a particular order, start from that order in your account.
            </p>
          )
        }
      ]}
    />
  );
}
