import type { Metadata } from 'next';

import { Biz, TextPage } from '@/components/sections/TextPage/TextPage';
import { trPages } from '@/content/pages.tr';
import { pageMetadata } from '@/lib/i18n/meta';

export const generateMetadata = ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> =>
  pageMetadata(params, { title: 'page.terms', path: '/legal/terms' });

export default async function Page({ params }: PageProps<'/[locale]/legal/terms'>) {
  const { locale } = await params;
  if (locale === 'tr') return <TextPage locale={locale} {...trPages.terms(locale)} />;
  return (
    <TextPage
      locale={locale}
      title="Terms"
      intro={<p>The terms for using this site and buying through it.</p>}
      sections={[
        {
          id: 'who',
          title: 'Who we are',
          body: (
            <p>
              This site is run by <Biz field="legalName" />, registered at <Biz field="registeredAddress" />, company number{' '}
              <Biz field="companyNumber" />. Contact: <Biz field="contactEmail" />.
            </p>
          )
        },
        {
          id: 'marketplace',
          title: 'A marketplace of independent shops',
          body: (
            <p>
              Items are sold and sent by independent shops. When you place an order, the contract to buy the item is between you and the
              shop that sells it. The site lets you browse, fill one bag and check out once.
            </p>
          )
        },
        {
          id: 'prices',
          title: 'Prices and orders',
          body: <p>Prices are shown in pounds sterling. The price and delivery cost for each shop are shown at checkout before you place an order.</p>
        },
        {
          id: 'cancel',
          title: 'Cancelling and returns',
          body: <p>Your legal rights to cancel and to return faulty goods are set out on the Returns and refunds page. Nothing in these terms limits them.</p>
        },
        {
          id: 'account',
          title: 'Your account',
          body: <p>Keep your sign-in details to yourself and give accurate information. Tell us if you think someone else has used your account.</p>
        }
      ]}
    />
  );
}
