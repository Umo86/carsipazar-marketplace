import { Suspense } from 'react';

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { AccountShell } from '@/components/flow/AccountShell';
import { formatDate, OrderBreakdown } from '@/components/flow/OrderBreakdown';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { retrieveCustomer } from '@/lib/data/customer';
import { getOrderView } from '@/lib/data/order-view';

export const metadata: Metadata = { title: 'Order', robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string; locale: string }> };

export default function OrderPage(props: Props) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  const { id, locale } = await params;
  const user = await retrieveCustomer();
  if (!user) redirect('/login?sessionRequired=true');
  const order = await getOrderView(id);
  if (!order) notFound();
  const numbers = order.shops.map(s => s.orderNo).filter(Boolean).join(', ');

  return (
    <AccountShell testId="order-detail-page">
      <Link href="/user/orders" className="btn-link">
        All orders
      </Link>
      <h1 className="heading-lg mt-4">Order {numbers}</h1>
      <p className="mt-2 text-soft">Placed on {formatDate(order.createdAt)}</p>
      <div className="mt-8">
        <OrderBreakdown order={order} locale={locale} />
      </div>
    </AccountShell>
  );
}
