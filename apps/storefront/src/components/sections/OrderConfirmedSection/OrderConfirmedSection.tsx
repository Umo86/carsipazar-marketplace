import Link from 'next/link';

import { OrderBreakdown } from '@/components/flow/OrderBreakdown';
import type { OrderView } from '@/lib/data/order-view';
import { EMAIL_ENABLED } from '@/lib/flow';
import { getMessages } from '@/lib/i18n/server';

export const OrderConfirmedSection = ({ order, locale }: { order: OrderView; locale: string }) => {
  const { t, tn } = getMessages(locale);
  const numbers = order.shops.map(s => s.orderNo).filter(Boolean);
  return (
    <div className="mx-auto max-w-3xl" data-testid="order-complete-container">
      <h1 className="heading-lg">{t('order.thanks')}</h1>
      <p className="mt-3 text-soft">
        {numbers.length ? `${tn('order.numbers', numbers.length, { list: numbers.join(', ') })} ` : ''}
        {EMAIL_ENABLED && order.email ? (
          <>
            {t('order.sentToA')} <span data-testid="order-email">{order.email}</span>{t('order.sentToB')}
          </>
        ) : order.fromAccount ? (
          <>{t('order.seeInAccount')}</>
        ) : (
          <>{t('order.keepNote')}</>
        )}
      </p>
      {order.address ? (
        <section className="mt-8" aria-labelledby="deliver-to">
          <h2 id="deliver-to" className="heading-sm">
            {t('order.deliveryAddress')}
          </h2>
          <p className="mt-2 text-soft" data-testid="order-address">
            {order.address.name}, {order.address.lines}
            {order.address.phone ? `, ${order.address.phone}` : ''}
          </p>
        </section>
      ) : null}
      <h2 className="heading-sm mb-4 mt-10">{t('checkout.yourOrder')}</h2>
      <OrderBreakdown order={order} locale={locale} />
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href={`/${locale}`} className="btn btn-primary">
          {t('bag.continueShopping')}
        </Link>
        {order.fromAccount ? (
          <Link href={`/${locale}/user/orders`} className="btn btn-secondary">
            {t('order.viewOrders')}
          </Link>
        ) : null}
      </div>
    </div>
  );
};
