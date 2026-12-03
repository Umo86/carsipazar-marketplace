import { Suspense } from 'react';

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { OrderBreakdown } from '@/components/flow/OrderBreakdown';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { retrieveCustomer } from '@/lib/data/customer';
import { getOrderView } from '@/lib/data/order-view';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { buildHreflangAlternates } from '@/lib/helpers/hreflang';
import { getMessages } from '@/lib/i18n/server';

type Props = { params: Promise<{ id: string; locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, locale } = await params;
  return {
    title: getMessages(locale).t('account.order'),
    robots: { index: false, follow: false },
    alternates: buildHreflangAlternates({ baseUrl: getBaseUrl(), path: `/user/orders/${id}`, locale })
  };
}

export default function OrderPage(props: Props) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  const { id, locale } = await params;
  const { t, date } = getMessages(locale);
  const user = await retrieveCustomer();
  if (!user) redirect(`/${locale}/login?sessionRequired=true`);
  const order = await getOrderView(id, locale);
  if (!order) notFound();
  const numbers = order.shops.map(s => s.orderNo).filter(Boolean).join(', ');

  return (
    <AccountShell testId="order-detail-page">
      <Link href={`/${locale}/user/orders`} className="btn-link">
        {t('account.allOrders')}
      </Link>
      <h1 className="heading-lg mt-4">{t('account.orderN', { n: numbers })}</h1>
      <p className="mt-2 text-soft">{t('account.placedOn', { date: order.createdAt ? date(order.createdAt) : '' })}</p>
      <div className="mt-8">
        <OrderBreakdown order={order} locale={locale} />
      </div>
    </AccountShell>
  );
}
