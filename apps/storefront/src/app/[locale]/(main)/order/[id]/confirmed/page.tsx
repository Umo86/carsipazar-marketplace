import { Suspense } from 'react';

import { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { OrderConfirmedSection } from '@/components/sections/OrderConfirmedSection/OrderConfirmedSection';
import { getOrderView } from '@/lib/data/order-view';

type Props = { params: Promise<{ id: string; locale: string }> };

export const metadata: Metadata = {
  title: 'Order placed',
  robots: { index: false, follow: false }
};

export default function OrderConfirmedPage(props: Props) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  const { id, locale } = await params;
  const order = await getOrderView(id);
  if (!order) notFound();
  return (
    <main className="wrap py-10 md:py-14">
      <OrderConfirmedSection order={order} locale={locale} />
    </main>
  );
}
