import { Suspense } from 'react';

import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { retrieveCustomer } from '@/lib/data/customer';
import { pageMetadata } from '@/lib/i18n/meta';
import { getMessages } from '@/lib/i18n/server';

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMetadata(params, { title: 'account.yourAccount', path: '/user', noindex: true });
}

export default function UserPage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const { t } = getMessages(locale);
  const user = await retrieveCustomer();
  if (!user) redirect(`/${locale}/login?sessionRequired=true&next=%2Fuser`);

  return (
    <AccountShell testId="account-page">
      <h1 className="heading-lg">{t('account.welcome', { name: user.first_name })}</h1>
      <p className="mt-2 text-soft">{t('account.ready')}</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {[
          [t('account.orders'), t('account.ordersDesc'), '/user/orders'],
          [t('account.addresses'), t('account.addressesDesc'), '/user/addresses'],
          [t('account.settings'), t('account.settingsDesc'), '/user/settings']
        ].map(([title, d, h]) => (
          <li key={h} className="border-t border-line pt-4">
            <Link href={`/${locale}${h}`} className="heading-sm underline underline-offset-4">
              {title}
            </Link>
            <p className="mt-1 text-soft">{d}</p>
          </li>
        ))}
      </ul>
    </AccountShell>
  );
}
