import { Suspense } from 'react';

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { CustomerTalkJsProvider } from '@/components/providers/TalkJs/CustomerTalkJsProvider';
import { UserMessagesSection } from '@/components/sections/UserMessagesSection/UserMessagesSection';
import { retrieveCustomer } from '@/lib/data/customer';
import { CHAT_ENABLED } from '@/lib/flow';
import { pageMetadata } from '@/lib/i18n/meta';
import { getMessages } from '@/lib/i18n/server';

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMetadata(params, { title: 'account.messages', path: '/user/messages', noindex: true });
}

export default function MessagesPage({ params }: { params: Promise<{ locale: string }> }) {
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
  if (!user) redirect(`/${locale}/login?sessionRequired=true&next=%2Fuser%2Fmessages`);

  return (
    <AccountShell testId="messages-page">
      <h1 className="heading-lg">{t('account.messages')}</h1>
      {CHAT_ENABLED ? (
        <div className="mt-6">
          <CustomerTalkJsProvider>
            <UserMessagesSection />
          </CustomerTalkJsProvider>
        </div>
      ) : (
        <p className="alert-line mt-6" data-testid="messaging-off">
          {t('account.messagingOff')}
        </p>
      )}
    </AccountShell>
  );
}
