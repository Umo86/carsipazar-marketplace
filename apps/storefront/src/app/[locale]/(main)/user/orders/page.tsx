import { Suspense } from 'react';

import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { formatDate } from '@/components/flow/OrderBreakdown';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { retrieveCustomer } from '@/lib/data/customer';
import { listOrderGroups } from '@/lib/data/orders';
import { convertToLocale } from '@/lib/helpers/money';

export const metadata: Metadata = { title: 'Orders', robots: { index: false, follow: false } };

export default function OrdersPage() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await retrieveCustomer();
  if (!user) redirect('/login?sessionRequired=true&next=%2Fuser%2Forders');
  const groups = await listOrderGroups();

  return (
    <AccountShell testId="orders-page">
      <h1 className="heading-lg">Orders</h1>
      {!groups.length ? (
        <div className="mt-8" data-testid="orders-empty-state">
          <p className="heading-sm" data-testid="no-orders-heading">
            No orders yet
          </p>
          <p className="mt-2 text-soft" data-testid="no-orders-description">
            When you place an order it will appear here.
          </p>
          <Link href="/categories" className="btn btn-primary mt-6">
            Start shopping
          </Link>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line" data-testid="orders-list">
          {groups.map(g => {
            const orders: any[] = g.orders ?? [];
            const currency = orders[0]?.currency_code ?? 'gbp';
            const lines = orders.reduce((n, o) => n + (o.items ?? []).reduce((m: number, i: any) => m + i.quantity, 0), 0);
            return (
              <li key={g.id} className="py-5" data-testid="order-row">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="heading-sm">
                    <Link href={`/user/orders/${g.id}`} className="underline underline-offset-4">
                      Order {orders.map(o => o.display_id).join(', ')}
                    </Link>
                  </p>
                  <p className="price">{convertToLocale({ amount: g.total ?? 0, currency_code: currency })}</p>
                </div>
                <p className="mt-1 text-soft">
                  {formatDate(g.created_at)}. {lines} {lines === 1 ? 'item' : 'items'} from {orders.map(o => o.seller?.name).filter(Boolean).join(' and ')}.
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </AccountShell>
  );
}
