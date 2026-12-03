import type { Metadata } from 'next';
import Link from 'next/link';

import { TextPage } from '@/components/sections/TextPage/TextPage';
import { trPages } from '@/content/pages.tr';
import { pageMetadata } from '@/lib/i18n/meta';
import { VENDOR_URL } from '@/lib/site';

export const generateMetadata = ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> =>
  pageMetadata(params, { title: 'page.help', path: '/help' });

export default async function HelpPage({ params }: PageProps<'/[locale]/help'>) {
  const { locale } = await params;
  if (locale === 'tr') return <TextPage locale={locale} {...trPages.help(locale)} />;
  const l = (p: string) => `/${locale}${p}`;
  return (
    <TextPage
      locale={locale}
      title="Help centre"
      intro={<p>Short answers to common questions. Each section links to the full page.</p>}
      sections={[
        {
          id: 'buying',
          title: 'Buying',
          body: (
            <>
              <p>CarsiPazar is a marketplace. Every item is sold and sent by an independent shop, but you fill one bag and pay once.</p>
              <p><Link href={l('/help/how-it-works')}>How CarsiPazar works</Link></p>
            </>
          )
        },
        {
          id: 'delivery',
          title: 'Delivery',
          body: (
            <>
              <p>Each shop sends its own items. You choose a delivery option for every shop in your bag at checkout, and the price is shown before you pay.</p>
              <p><Link href={l('/help/delivery')}>Delivery</Link></p>
            </>
          )
        },
        {
          id: 'returns',
          title: 'Returns',
          body: (
            <>
              <p>You can cancel most online orders within 14 days of receiving them. Faulty items have separate rights.</p>
              <p><Link href={l('/help/returns')}>Returns and refunds</Link></p>
            </>
          )
        },
        {
          id: 'shops',
          title: 'Shops',
          body: (
            <>
              <p>Browse the independent shops selling here and see everything each one sells.</p>
              <p><Link href={l('/sellers')}>All shops</Link></p>
            </>
          )
        },
        {
          id: 'selling',
          title: 'Selling',
          body: (
            <>
              <p>Shops manage their products, prices and orders in a separate seller area.</p>
              <p><a href={VENDOR_URL}>Sell on CarsiPazar</a></p>
            </>
          )
        },
        {
          id: 'account',
          title: 'Account',
          body: (
            <>
              <p>With an account you can see your orders and save addresses. If you forget your password, use the link on the sign-in page.</p>
              <p><Link href={l('/login')}>Sign in</Link>, <Link href={l('/register')}>create an account</Link>, or <Link href={l('/contact')}>contact us</Link>.</p>
              <p>
                <Link href={l('/legal/terms')}>Terms</Link>, <Link href={l('/legal/privacy')}>privacy</Link> and <Link href={l('/legal/cookies')}>cookies</Link>.
              </p>
            </>
          )
        }
      ]}
    />
  );
}
