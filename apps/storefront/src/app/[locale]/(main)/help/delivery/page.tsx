import type { Metadata } from 'next';
import Link from 'next/link';

import { TextPage } from '@/components/sections/TextPage/TextPage';
import { trPages } from '@/content/pages.tr';
import { pageMetadata } from '@/lib/i18n/meta';

export const generateMetadata = ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> =>
  pageMetadata(params, { title: 'page.delivery', path: '/help/delivery' });

export default async function Page({ params }: PageProps<'/[locale]/help/delivery'>) {
  const { locale } = await params;
  if (locale === 'tr') return <TextPage locale={locale} {...trPages.delivery(locale)} />;
  return (
    <TextPage
      locale={locale}
      crumb={{ label: 'Help centre', path: '/help' }}
      title="Delivery"
      intro={<p>Each independent shop sends its own items, so delivery options and prices depend on the shop.</p>}
      sections={[
        {
          id: 'options',
          title: 'Choosing delivery',
          body: (
            <p>
              At checkout, after you enter your address, you see the delivery options each shop in your bag offers, with their prices. You
              choose one for each shop and see the total before you place the order.
            </p>
          )
        },
        {
          id: 'separate',
          title: 'Items from different shops',
          body: <p>Items from different shops are sent separately, so they may not arrive together.</p>
        },
        {
          id: 'problems',
          title: 'A problem with a delivery',
          body: (
            <p>
              See your order in your account, or <Link href={`/${locale}/contact`}>contact us</Link>. For items that arrive damaged or faulty,
              read <Link href={`/${locale}/help/returns`}>Returns and refunds</Link>.
            </p>
          )
        }
      ]}
    />
  );
}
