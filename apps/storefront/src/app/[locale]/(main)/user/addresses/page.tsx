import { Suspense } from 'react';

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { Addresses } from '@/components/organisms/Addressess/Addresses';
import { retrieveCustomer } from '@/lib/data/customer';
import { listRegions } from '@/lib/data/regions';

export const metadata: Metadata = { title: 'Addresses', robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await retrieveCustomer();
  const regions = await listRegions();
  if (!user) redirect('/login?sessionRequired=true&next=%2Fuser%2Faddresses');
  return (
    <AccountShell testId="addresses-page">
      <Addresses user={user} regions={regions} />
    </AccountShell>
  );
}
