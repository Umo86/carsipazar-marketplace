import Image from 'next/image';
import Link from 'next/link';

import { convertToLocale } from '@/lib/helpers/money';
import { deliveryName } from '@/lib/i18n/catalogue';
import { getMessages } from '@/lib/i18n/server';
import type { OrderView } from '@/lib/data/order-view';

const money = (amount: number, currency: string) => convertToLocale({ amount, currency_code: currency });

/** Every shop's order with its lines and delivery, then the totals. Used on the confirmation page and in the account. */
export function OrderBreakdown({ order, locale }: { order: OrderView; locale: string }) {
  const { t } = getMessages(locale);
  return (
    <div data-testid="order-breakdown">
      <div className="space-y-10">
        {order.shops.map((shop, i) => (
          <section key={`${shop.name}-${i}`} aria-labelledby={`shop-${i}`} data-testid="order-shop">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
              <h3 id={`shop-${i}`} className="heading-sm">
                {t('bag.soldBy')}{' '}
                {shop.handle ? (
                  <Link href={`/${locale}/sellers/${shop.handle}`} className="underline underline-offset-2">
                    {shop.name}
                  </Link>
                ) : (
                  shop.name
                )}
              </h3>
              {shop.orderNo ? <p className="text-soft">{t('account.orderN', { n: shop.orderNo })}</p> : null}
            </div>
            <ul className="divide-y divide-line">
              {shop.lines.map((line, j) => (
                <li key={j} className="flex gap-4 py-4" data-testid="order-line">
                  {line.thumb ? (
                    <div className="relative h-24 w-[72px] shrink-0 bg-mist">
                      <Image src={line.thumb} alt="" fill sizes="72px" className="object-cover" />
                    </div>
                  ) : null}
                  <div className="min-w-0 flex-1">
                    {line.handle ? (
                      <Link href={`/${locale}/products/${line.handle}`} className="hover:underline">
                        {line.title}
                      </Link>
                    ) : (
                      <p>{line.title}</p>
                    )}
                    {line.option ? <p className="text-[14px] text-soft">{line.option}</p> : null}
                    <p className="text-[14px] text-soft">{t('bag.quantityN', { n: line.qty })}</p>
                  </div>
                  <p className="price shrink-0">{money(line.total, order.currency)}</p>
                </li>
              ))}
            </ul>
            <div className="flex justify-between border-t border-line pt-3 text-[14px] text-soft">
              <span>{t('summary.delivery')}{shop.deliveryName ? `, ${deliveryName(locale, shop.deliveryName)}` : ''}</span>
              <span>{money(shop.delivery ?? 0, order.currency)}</span>
            </div>
          </section>
        ))}
      </div>
      <dl className="panel mt-10 max-w-md space-y-2 md:ml-auto" data-testid="order-totals">
        <div className="flex justify-between">
          <dt className="text-soft">{t("summary.items")}</dt>
          <dd>{money(order.items, order.currency)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-soft">{t("summary.delivery")}</dt>
          <dd>{money(order.delivery, order.currency)}</dd>
        </div>
        <div className="flex justify-between border-t border-line-strong pt-3 text-[17px] font-medium">
          <dt>{t('summary.total')}</dt>
          <dd data-testid="order-total">{money(order.total, order.currency)}</dd>
        </div>
      </dl>
    </div>
  );
}
