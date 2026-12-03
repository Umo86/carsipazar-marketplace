import { Suspense } from 'react';

import { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { OrderConfirmedSection } from '@/components/sections/OrderConfirmedSection/OrderConfirmedSection';
import { getOrderView } from '@/lib/data/order-view';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { buildHreflangAlternates } from '@/lib/helpers/hreflang';
import { getMessages } from '@/lib/i18n/server';

type Props = { params: Promise<{ id: string; locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, locale } = await params;
  return {
    title: getMessages(locale).t('order.placed'),
    robots: { index: false, follow: false },
    alternates: buildHreflangAlternates({ baseUrl: getBaseUrl(), path: `/order/${id}/confirmed`, locale })
  };
}

export default function OrderConfirmedPage(props: Props) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  const { id, locale } = await params;
  const order = await getOrderView(id, locale);
  if (!order) notFound();
  return (
    <main className="wrap py-10 md:py-14">
      <OrderConfirmedSection order={order} locale={locale} />
    </main>
  );
}
