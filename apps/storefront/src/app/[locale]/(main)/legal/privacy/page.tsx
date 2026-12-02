import type { Metadata } from 'next';
import Link from 'next/link';

import { Biz, TextPage } from '@/components/sections/TextPage/TextPage';

export const metadata: Metadata = { title: 'Privacy' };

export default async function Page({ params }: PageProps<'/[locale]/legal/privacy'>) {
  const { locale } = await params;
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
            <p>
              The shop that sells an item receives what it needs to send it to you, such as your name, delivery address and order details. The
              site is hosted in the UK on the operator&apos;s own server. Once online card payments are switched on, a payment provider will
              process your payment details.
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
              See <Link href={`/${locale}/legal/cookies`}>Cookies</Link>.
            </p>
          )
        }
      ]}
    />
  );
}
