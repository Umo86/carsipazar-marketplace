'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useLocale, useT } from '@/components/providers/Locale/LocaleProvider';
import { signout } from '@/lib/data/customer';
import { CHAT_ENABLED } from '@/lib/flow';
import type { MessageKey } from '@/lib/i18n/translate';

const items: { label: MessageKey; href: string; exact?: boolean }[] = [
  { label: 'account.title', href: '/user', exact: true },
  { label: 'account.orders', href: '/user/orders' },
  { label: 'account.addresses', href: '/user/addresses' },
  ...(CHAT_ENABLED ? [{ label: 'account.messages' as MessageKey, href: '/user/messages' }] : []),
  { label: 'account.settings', href: '/user/settings' }
];

export const UserNavigation = () => {
  const { t } = useT();
  const locale = useLocale();
  const path = usePathname() || '';
  const bare = path.replace(/^\/[a-z]{2}(?=\/|$)/i, '');

  return (
    <nav aria-label={t('account.yourAccount')} className="acct-nav min-w-0 max-w-full md:border-r md:border-line md:pr-4">
      <ul className="flex max-w-full gap-1 overflow-x-auto md:block">
        {items.map(item => {
          const active = item.exact ? bare === item.href : bare === item.href || bare.startsWith(item.href + '/');
          return (
            <li key={item.href} className="shrink-0">
              <Link href={`/${locale}${item.href}`} aria-current={active ? 'page' : undefined}>
                {t(item.label)}
              </Link>
            </li>
          );
        })}
        <li className="shrink-0">
          <button type="button" onClick={() => signout(locale)} data-testid="logout-button">
            {t('account.logOut')}
          </button>
        </li>
      </ul>
    </nav>
  );
};
