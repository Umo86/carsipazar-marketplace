import { Suspense } from 'react';

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { Addresses } from '@/components/organisms/Addressess/Addresses';
import { retrieveCustomer } from '@/lib/data/customer';
import { listRegions } from '@/lib/data/regions';
import { pageMetadata } from '@/lib/i18n/meta';

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMetadata(params, { title: 'account.addresses', path: '/user/addresses', noindex: true });
}

export default function Page({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const user = await retrieveCustomer();
  const regions = await listRegions();
  if (!user) redirect(`/${locale}/login?sessionRequired=true&next=%2Fuser%2Faddresses`);
  return (
    <AccountShell testId="addresses-page">
      <Addresses user={user} regions={regions} />
    </AccountShell>
  );
}
