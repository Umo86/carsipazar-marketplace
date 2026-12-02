import { Suspense } from 'react';

import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { retrieveCustomer } from '@/lib/data/customer';

export const metadata: Metadata = { title: 'Your account', robots: { index: false, follow: false } };

export default function UserPage() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await retrieveCustomer();
  if (!user) redirect('/login?sessionRequired=true&next=%2Fuser');

  return (
    <AccountShell testId="account-page">
      <h1 className="heading-lg">Welcome, {user.first_name}</h1>
      <p className="mt-2 text-soft">Your account is ready.</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {[
          ['Orders', 'See what you have bought and from which shop.', '/user/orders'],
          ['Addresses', 'Save places you want things delivered to.', '/user/addresses'],
          ['Settings', 'Change your name and phone number.', '/user/settings']
        ].map(([t, d, h]) => (
          <li key={h} className="border-t border-line pt-4">
            <Link href={h} className="heading-sm underline underline-offset-4">
              {t}
            </Link>
            <p className="mt-1 text-soft">{d}</p>
          </li>
        ))}
      </ul>
    </AccountShell>
  );
}
