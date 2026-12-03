import { Suspense } from 'react';

import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { retrieveCustomer } from '@/lib/data/customer';
import { listOrderGroups } from '@/lib/data/orders';
import { convertToLocale } from '@/lib/helpers/money';
import { pageMetadata } from '@/lib/i18n/meta';
import { getMessages } from '@/lib/i18n/server';

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMetadata(params, { title: 'account.orders', path: '/user/orders', noindex: true });
}

export default function OrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const { t, tn, date } = getMessages(locale);
  const user = await retrieveCustomer();
  if (!user) redirect(`/${locale}/login?sessionRequired=true&next=%2Fuser%2Forders`);
  const groups = await listOrderGroups();

  return (
    <AccountShell testId="orders-page">
      <h1 className="heading-lg">{t('account.orders')}</h1>
      {!groups.length ? (
        <div className="mt-8" data-testid="orders-empty-state">
          <p className="heading-sm" data-testid="no-orders-heading">
            {t('account.noOrders')}
          </p>
          <p className="mt-2 text-soft" data-testid="no-orders-description">
            {t('account.noOrdersText')}
          </p>
          <Link href={`/${locale}/categories`} className="btn btn-primary mt-6">
            {t('bag.startShopping')}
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
                    <Link href={`/${locale}/user/orders/${g.id}`} className="underline underline-offset-4">
                      {t('account.orderN', { n: orders.map(o => o.display_id).join(', ') })}
                    </Link>
                  </p>
                  <p className="price">{convertToLocale({ amount: g.total ?? 0, currency_code: currency })}</p>
                </div>
                <p className="mt-1 text-soft">
                  {t('account.orderSummary', {
                    date: g.created_at ? date(g.created_at) : '',
                    items: tn('account.itemCount', lines),
                    shops: orders.map(o => o.seller?.name).filter(Boolean).join(t('common.and'))
                  })}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </AccountShell>
  );
}
