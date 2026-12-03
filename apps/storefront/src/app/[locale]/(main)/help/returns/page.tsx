import type { Metadata } from 'next';
import Link from 'next/link';

import { TextPage } from '@/components/sections/TextPage/TextPage';
import { trPages } from '@/content/pages.tr';
import { pageMetadata } from '@/lib/i18n/meta';

export const generateMetadata = ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> =>
  pageMetadata(params, { title: 'page.returns', path: '/help/returns' });

export default async function Page({ params }: PageProps<'/[locale]/help/returns'>) {
  const { locale } = await params;
  if (locale === 'tr') return <TextPage locale={locale} {...trPages.returns(locale)} />;
  return (
    <TextPage
      locale={locale}
      crumb={{ label: 'Help centre', path: '/help' }}
      title="Returns and refunds"
      intro={<p>Your rights when you buy online, and how to start a return. This page summarises the law; it does not replace it.</p>}
      sections={[
        {
          id: 'cancel',
          title: 'Your right to cancel',
          body: (
            <>
              <p>
                When you buy from a shop online you can usually cancel and return the goods within 14 days of receiving them, without giving a
                reason. You then have a further 14 days to send them back, and the shop must refund you.
              </p>
              <p>The usual exceptions to this right are:</p>
              <ul>
                <li>goods made to your specification or clearly personalised;</li>
                <li>goods that could spoil or expire quickly;</li>
                <li>sealed goods that are not suitable to be returned for health or hygiene reasons once opened;</li>
                <li>sealed audio, video or software once unsealed.</li>
              </ul>
            </>
          )
        },
        {
          id: 'faulty',
          title: 'Faulty items',
          body: (
            <p>
              Goods must be of satisfactory quality, fit for purpose and as described. If an item is faulty you can reject it within 30 days
              of getting it for a refund. After that, you are generally entitled to a repair or a replacement.
            </p>
          )
        },
        {
          id: 'start',
          title: 'How to start a return',
          body: (
            <>
              <p>
                Open the order in your account. When an order is shown as delivered, the order page offers a way to request a return. Pick the
                items and follow the steps.
              </p>
              <p>
                If you cannot do that, or you have a question first, <Link href={`/${locale}/contact`}>contact us</Link> and give your order number.
              </p>
            </>
          )
        },
        {
          id: 'shops',
          title: 'Who handles the return',
          body: <p>Each item is sold by an independent shop, so the shop that sold it is the one that accepts the return and refunds you.</p>
        }
      ]}
    />
  );
}
