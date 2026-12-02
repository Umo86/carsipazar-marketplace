'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { signout } from '@/lib/data/customer';
import { CHAT_ENABLED } from '@/lib/flow';

const items = [
  { label: 'Account', href: '/user', exact: true },
  { label: 'Orders', href: '/user/orders' },
  { label: 'Addresses', href: '/user/addresses' },
  ...(CHAT_ENABLED ? [{ label: 'Messages', href: '/user/messages' }] : []),
  { label: 'Settings', href: '/user/settings' }
];

export const UserNavigation = () => {
  const path = usePathname() || '';
  const bare = path.replace(/^\/[a-z]{2}(?=\/|$)/i, '');

  return (
    <nav aria-label="Your account" className="acct-nav min-w-0 max-w-full md:border-r md:border-line md:pr-4">
      <ul className="flex max-w-full gap-1 overflow-x-auto md:block">
        {items.map(item => {
          const active = item.exact ? bare === item.href : bare === item.href || bare.startsWith(item.href + '/');
          return (
            <li key={item.href} className="shrink-0">
              <Link href={item.href} aria-current={active ? 'page' : undefined}>
                {item.label}
              </Link>
            </li>
          );
        })}
        <li className="shrink-0">
          <button type="button" onClick={() => signout()} data-testid="logout-button">
            Log out
          </button>
        </li>
      </ul>
    </nav>
  );
};
