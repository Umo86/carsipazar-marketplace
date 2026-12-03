import { Suspense } from 'react';

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { ProfileDetails } from '@/components/molecules/ProfileDetails/ProfileDetails';
import { ProfilePassword } from '@/components/molecules/ProfileDetails/ProfilePassword';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { retrieveCustomer } from '@/lib/data/customer';
import { pageMetadata } from '@/lib/i18n/meta';
import { getMessages } from '@/lib/i18n/server';

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMetadata(params, { title: 'account.settings', path: '/user/settings', noindex: true });
}

export default function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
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
  if (!user) redirect(`/${locale}/login?sessionRequired=true&next=%2Fuser%2Fsettings`);
  return (
    <AccountShell testId="profile-settings-page">
      <h1 className="heading-lg mb-8">{t('account.settings')}</h1>
      <ProfileDetails user={user} />
      <ProfilePassword user={user} />
    </AccountShell>
  );
}
