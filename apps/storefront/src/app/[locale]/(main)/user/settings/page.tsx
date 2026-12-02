import { Suspense } from 'react';

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { ProfileDetails } from '@/components/molecules/ProfileDetails/ProfileDetails';
import { ProfilePassword } from '@/components/molecules/ProfileDetails/ProfilePassword';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { retrieveCustomer } from '@/lib/data/customer';

export const metadata: Metadata = { title: 'Settings', robots: { index: false, follow: false } };

export default function SettingsPage() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await retrieveCustomer();
  if (!user) redirect('/login?sessionRequired=true&next=%2Fuser%2Fsettings');
  return (
    <AccountShell testId="profile-settings-page">
      <h1 className="heading-lg mb-8">Settings</h1>
      <ProfileDetails user={user} />
      <ProfilePassword user={user} />
    </AccountShell>
  );
}
