import { ReactNode } from 'react';

import { retrieveCustomer } from '@/lib/data/customer';
import { CHAT_APP_ID } from '@/lib/flow';

/** Wraps children in a chat session, but only when chat is switched on and someone is signed in. */
export async function CustomerTalkJsProvider({ children }: { children: ReactNode }) {
  if (!CHAT_APP_ID) {
    return <>{children}</>;
  }
  const user = await retrieveCustomer();

  if (!user?.id || !user.email) {
    return <>{children}</>;
  }

  const { TalkJsProvider } = await import('./TalkJsProvider');

  return (
    <TalkJsProvider
      appId={CHAT_APP_ID}
      userId={user.id}
      userName={[user.first_name, user.last_name].filter(Boolean).join(' ') || 'User'}
      userEmail={user.email}
    >
      {children}
    </TalkJsProvider>
  );
}
