'use client';

import Image from 'next/image';

import { HttpTypes } from '@medusajs/types';

import { Picture } from '@/components/atoms/Picture/Picture';
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import type { CardInfo } from '@/lib/data/offer-index';
import { formatMoney } from '@/lib/helpers/get-card-price';
import { localTitle } from '@/lib/i18n/local-text';
import { cn } from '@/lib/utils';
import { Product } from '@/types/product';

type CardProduct = (HttpTypes.StoreProduct | Product) & {
};

export const CARD_SIZES = '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw';

/**
 * Product card: one link around a 3:4 picture, the shop, a two-line title and the price.
 * The old `Product` mock type is still accepted for the home page; everything else is a store product.
 */
export const ProductCard = ({
  product,
  className,
  info,
  priority = false,
  sizes = CARD_SIZES
}: {
  product: CardProduct;
  className?: string;
  /** Shop, price and offer for this card, from `withShops()` in lib/data/listing. Without it no price is shown. */
  info?: CardInfo;
  priority?: boolean;
  sizes?: string;
}) => {
  const { t, locale } = useT();
  if (!product) return null;

  const storeProduct = product as HttpTypes.StoreProduct;
  const price = info?.price ?? null;
  const title = String(localTitle(product as never, locale) || t('product.fallbackTitle'));
  const shop = info?.shop ?? null;
  const images = (storeProduct.images ?? []) as { url: string }[];
  const first = product.thumbnail || images[0]?.url || null;
  const second = images.find((image) => image.url && image.url !== first)?.url ?? null;

  return (
    <LocalizedClientLink
      href={info?.offerId ? `/products/${product.handle}?offer=${info.offerId}` : `/products/${product.handle}`}
      className={cn('group relative block', className)}
      data-testid="product-card"
      data-product-handle={product.handle}
    >
      <div className="relative" data-testid="product-card-image-container">
        <Picture src={first} alt="" ratio="3 / 4" sizes={sizes} priority={priority} />
        {second ? (
          <Image
            src={second}
            alt=""
            fill
            sizes={sizes}
            loading="lazy"
            className="absolute inset-0 hidden object-cover opacity-0 transition-opacity duration-150 motion-reduce:transition-none md:block md:group-hover:opacity-100 md:group-focus-visible:opacity-100"
            data-testid="product-card-second-image"
          />
        ) : null}
        {price?.soldOut ? (
          <span className="absolute left-0 top-0 bg-ink px-2 py-1 text-[12px] leading-4 text-paper" data-testid="product-card-sold-out">
            {t('product.soldOut')}
          </span>
        ) : price?.onSale ? (
          <span className="absolute left-0 top-0 bg-sale px-2 py-1 text-[12px] leading-4 text-paper" data-testid="product-card-sale-badge">
            {t('nav.sale')}
          </span>
        ) : null}
      </div>
      <div className="mt-3" data-testid="product-card-info">
        {shop ? (
          <p className="text-sm text-soft truncate" data-testid="product-card-shop">
            {shop}
          </p>
        ) : null}
        <h3 className="mt-0.5 line-clamp-2 text-[14px] font-normal leading-[19px]" data-testid="product-card-title">
          {title}
        </h3>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2" data-testid="product-card-price">
          {price && price.amount !== null ? (
            price.onSale ? (
              <>
                <span className="price text-sale" data-testid="product-card-current-price">
                  <span className="sr-only">{t('product.now')} </span>
                  {formatMoney(price.amount, price.currency)}
                </span>
                <span className="text-sm text-soft line-through" data-testid="product-card-original-price">
                  <span className="sr-only">{t('product.was')} </span>
                  {formatMoney(price.originalAmount, price.currency)}
                </span>
              </>
            ) : (
              <span className="price" data-testid="product-card-current-price">
                {price.isRange ? <span className="font-normal text-soft">{t('product.from')} </span> : null}
                {formatMoney(price.amount, price.currency)}
              </span>
            )
          ) : null}
        </p>
      </div>
    </LocalizedClientLink>
  );
};

export const ProductCardSkeleton = () => (
  <div aria-hidden="true" data-testid="product-card-skeleton">
    <div className="aspect-[3/4] w-full animate-pulse bg-mist" />
    <div className="mt-3 h-3 w-1/3 animate-pulse bg-mist" />
    <div className="mt-2 h-4 w-4/5 animate-pulse bg-mist" />
    <div className="mt-2 h-4 w-1/4 animate-pulse bg-mist" />
  </div>
);
