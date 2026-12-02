import { Suspense } from 'react';

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { CustomerTalkJsProvider } from '@/components/providers/TalkJs/CustomerTalkJsProvider';
import { UserMessagesSection } from '@/components/sections/UserMessagesSection/UserMessagesSection';
import { retrieveCustomer } from '@/lib/data/customer';
import { CHAT_ENABLED } from '@/lib/flow';

export const metadata: Metadata = { title: 'Messages', robots: { index: false, follow: false } };

export default function MessagesPage() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await retrieveCustomer();
  if (!user) redirect('/login?sessionRequired=true&next=%2Fuser%2Fmessages');

  return (
    <AccountShell testId="messages-page">
      <h1 className="heading-lg">Messages</h1>
      {CHAT_ENABLED ? (
        <div className="mt-6">
          <CustomerTalkJsProvider>
            <UserMessagesSection />
          </CustomerTalkJsProvider>
        </div>
      ) : (
        <p className="alert-line mt-6" data-testid="messaging-off">
          Messaging is not switched on yet. For now, please use the contact page to reach us.
        </p>
      )}
    </AccountShell>
  );
}
