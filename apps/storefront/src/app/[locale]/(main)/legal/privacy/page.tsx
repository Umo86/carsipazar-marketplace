import type { Metadata } from 'next';
import Link from 'next/link';

import { Biz, TextPage } from '@/components/sections/TextPage/TextPage';
import { trPages } from '@/content/pages.tr';
import { pageMetadata } from '@/lib/i18n/meta';

export const generateMetadata = ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> =>
  pageMetadata(params, { title: 'page.privacy', path: '/legal/privacy' });

export default async function Page({ params }: PageProps<'/[locale]/legal/privacy'>) {
  const { locale } = await params;
  if (locale === 'tr') return <TextPage locale={locale} {...trPages.privacy(locale)} />;
  return (
    <TextPage
      locale={locale}
      title="Privacy"
      intro={<p>What this site stores about you, why, and what your rights are.</p>}
      sections={[
        {
          id: 'who',
          title: 'Who is responsible',
          body: (
            <p>
              <Biz field="legalName" />, <Biz field="registeredAddress" />. Contact: <Biz field="contactEmail" />.
            </p>
          )
        },
        {
          id: 'stored',
          title: 'What we store',
          body: (
            <ul>
              <li>Account: your name and email address, and your password in a protected form.</li>
              <li>Addresses you add or use at checkout.</li>
              <li>Your bag, while you shop.</li>
              <li>Orders: the items, prices, addresses and delivery choices, so the shops can send them and you can see them in your account.</li>
            </ul>
          )
        },
        {
          id: 'sharing',
          title: 'Who sees it',
          body: (
            <>
              <p>
                The shop that sells an item receives what it needs to send it to you, such as your name, delivery address and order details.
                The site runs on a rented server in the UK (Hostinger).
              </p>
              <p>
                Product photographs and the home page video are currently loaded from Pexels (images.pexels.com, videos.pexels.com). Pexels and
                its network provider Cloudflare therefore receive your IP address and may set their own cookies.
              </p>
              <p>
                Card payment is not switched on yet. When it is, Stripe will process payments and set its own cookies at checkout, and this
                page will be updated.
              </p>
            </>
          )
        },
        {
          id: 'device',
          title: 'Kept on your device',
          body: (
            <p>
              Your browser keeps a &ldquo;recently viewed&rdquo; list on your device only (local storage, key <code>carsipazar.recentlyViewed</code>). It is never
              sent to us.
            </p>
          )
        },
        {
          id: 'rights',
          title: 'Your rights',
          body: (
            <p>
              You can ask to see, correct or delete your personal data, and to object to or restrict how it is used. Contact us using the
              details above. You can also complain to the Information Commissioner&apos;s Office.
            </p>
          )
        },
        {
          id: 'cookies',
          title: 'Cookies',
          body: (
            <p>
              This site sets <code>_medusa_cache_id</code> (an anonymous cache identifier), <code>_medusa_cart_id</code> (your bag, 7 days) and{' '}
              <code>_medusa_jwt</code> (keeps you signed in, 7 days). See <Link href={`/${locale}/legal/cookies`}>Cookies</Link> for the full list.
            </p>
          )
        }
      ]}
    />
  );
}
