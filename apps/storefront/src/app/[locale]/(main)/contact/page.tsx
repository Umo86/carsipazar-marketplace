import type { Metadata } from 'next';
import Link from 'next/link';

import { Biz, TextPage } from '@/components/sections/TextPage/TextPage';
import { trPages } from '@/content/pages.tr';
import { pageMetadata } from '@/lib/i18n/meta';

export const generateMetadata = ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> =>
  pageMetadata(params, { title: 'page.contact', path: '/contact' });

export default async function Page({ params }: PageProps<'/[locale]/contact'>) {
  const { locale } = await params;
  if (locale === 'tr') return <TextPage locale={locale} {...trPages.contact(locale)} />;
  return (
    <TextPage
      locale={locale}
      title="Contact us"
      intro={<p>For questions about your account, the site, or an order.</p>}
      sections={[
        {
          id: 'us',
          title: 'CarsiPazar',
          body: (
            <>
              <p>We do not have a support email address yet. If your question is about an order, open the order in your account.</p>
              <ul>
              <li>Email: <Biz field="contactEmail" /></li>
              <li>Business: <Biz field="legalName" /></li>
              <li>Address: <Biz field="registeredAddress" /></li>
              <li>Company number: <Biz field="companyNumber" /></li>
              </ul>
            </>
          )
        },
        {
          id: 'order',
          title: 'About an order',
          body: (
            <p>
              Please give your order number. You can find it in your <Link href={`/${locale}/user/orders`}>orders</Link> once signed in. For
              returns, read <Link href={`/${locale}/help/returns`}>Returns and refunds</Link> first.
            </p>
          )
        }
      ]}
    />
  );
}
