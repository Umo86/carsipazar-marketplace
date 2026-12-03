'use client';

import Image from 'next/image';

import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { DeleteCartItemButton } from '@/components/molecules/DeleteCartItemButton/DeleteCartItemButton';
import { UpdateCartItemButton } from '@/components/molecules/UpdateCartItemButton/UpdateCartItemButton';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { lineOptionText } from '@/lib/i18n/catalogue';
import { lineOptions } from '@/lib/flow-cart';
import { convertToLocale } from '@/lib/helpers/money';
import { localLineTitle } from '@/lib/i18n/local-text';

type Props = {
  item: any;
  currencyCode: string;
  size?: 'drawer' | 'page' | 'review';
  pending?: boolean;
  onNavigate?: () => void;
  editable?: boolean;
};

/** One bag line: picture, title (a link), options, quantity and price. */
export function BagLine({ item, currencyCode, size = 'page', pending, onNavigate, editable = true }: Props) {
  const href = item.product_handle ? `/products/${item.product_handle}` : undefined;
  const { t, locale } = useT();
  const options = lineOptions(item);
  const lineTitle = localLineTitle(item, locale);
  const dims = size === 'drawer' ? 'h-[104px] w-[78px]' : size === 'review' ? 'h-[80px] w-[60px]' : 'h-[132px] w-[99px]';
  const px = size === 'drawer' ? 78 : size === 'review' ? 60 : 99;

  const image = item.thumbnail ? (
    <Image src={decodeURIComponent(item.thumbnail)} alt="" fill sizes={`${px}px`} className="object-cover" />
  ) : (
    <Image src="/images/placeholder.svg" alt="" fill sizes={`${px}px`} className="object-contain p-4 opacity-30" />
  );

  return (
    <li className="flex gap-4 py-4" aria-busy={pending || undefined} data-testid="cart-line" data-line-id={item.id}>
      <div className={`relative shrink-0 bg-mist ${dims}`} data-testid="cart-item-image">
        {href ? (
          <LocalizedClientLink href={href} onClick={onNavigate} aria-hidden="true" tabIndex={-1} className="absolute inset-0">
            {image}
          </LocalizedClientLink>
        ) : (
          image
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] leading-[1.35]" data-testid="cart-item-title">
              {href ? (
                <LocalizedClientLink href={href} onClick={onNavigate} className="hover:underline">
                  {lineTitle}
                </LocalizedClientLink>
              ) : (
                lineTitle
              )}
            </p>
            <div className="mt-1 text-[13px] text-soft" data-testid="cart-item-details">
              {options.map(([k, v]) => (
                <p key={k}>{lineOptionText(locale, k, v)}</p>
              ))}
              {size === 'review' ? <p>{t('bag.quantityN', { n: item.quantity })}</p> : null}
            </div>
          </div>
          <p className="price shrink-0 data-[pending=true]:text-soft" data-pending={!!pending} data-testid="cart-item-price">
            {convertToLocale({ amount: item.subtotal ?? 0, currency_code: currencyCode })}
          </p>
        </div>
        {editable && size !== 'review' ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <UpdateCartItemButton quantity={item.quantity} lineItemId={item.id} max={item.stock} compact={size === 'drawer'} />
            <DeleteCartItemButton id={item.id} title={lineTitle} />
          </div>
        ) : null}
      </div>
    </li>
  );
}

export function ShopHeading({ name, handle, onNavigate }: { name: string; handle?: string; onNavigate?: () => void }) {
  const { t } = useT();
  return (
    <p className="border-b border-line pb-2 text-[14px] text-soft" data-testid="cart-shop-heading">
      {t('bag.soldBy')}{' '}
      {handle ? (
        <LocalizedClientLink href={`/sellers/${handle}`} onClick={onNavigate} className="text-ink underline underline-offset-2">
          {name}
        </LocalizedClientLink>
      ) : (
        <span className="text-ink">{name}</span>
      )}
    </p>
  );
}
