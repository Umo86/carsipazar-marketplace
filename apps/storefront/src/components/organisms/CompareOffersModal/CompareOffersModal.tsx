'use client';

import { useEffect, useRef } from 'react';

import Link from 'next/link';

import { useCartContext } from '@/components/providers';
import { useCartDrawer } from '@/components/providers/Cart/drawer';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { StoreOffer, getOfferStock, isPurchasable, rankOffers } from '@/lib/helpers/buybox';
import { formatMoney, getOfferPrice } from '@/lib/helpers/get-card-price';
import { toast } from '@/lib/helpers/toast';

/** Lists every shop selling the chosen variant, cheapest first, each with its own add to bag button. */
export const CompareOffersModal = ({
  offers,
  locale,
  variantLabel,
  onClose
}: {
  offers: StoreOffer[];
  locale: string;
  variantLabel?: string;
  onClose: () => void;
}) => {
  const { t, tn } = useT();
  const { addToCart } = useCartContext();
  const { openDrawer } = useCartDrawer();
  const closeRef = useRef<HTMLButtonElement>(null);
  const ranked = rankOffers(offers);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const handleAdd = async (offer: StoreOffer) => {
    const total = offer.calculated_price?.calculated_amount ?? 0;
    const subtotal = offer.calculated_price?.calculated_amount_without_tax ?? total;
    onClose();
    openDrawer();
    try {
      await addToCart({
        offerId: offer.id,
        quantity: 1,
        countryCode: locale,
        optimisticItem: {
          currencyCode: (offer.calculated_price?.currency_code || 'gbp').toLowerCase(),
          item: {
            thumbnail: offer.product?.thumbnail || '',
            product_title: offer.product?.title,
            product: offer.product ? { id: offer.product.id, title: offer.product.title, metadata: offer.product.metadata } as never : undefined,
            quantity: 1,
            subtotal,
            total,
            tax_total: total - subtotal,
            variant_id: offer.variant_id,
            product_id: offer.product_id,
            metadata: { offer_id: offer.id }
          }
        }
      });
    } catch {
      toast.error({ title: t('product.addFailed'), description: t('product.addFailedText') });
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center" data-testid="compare-offers-modal">
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-labelledby="compare-title" className="relative z-10 max-h-[85vh] w-full max-w-[600px] overflow-y-auto bg-paper">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="compare-title" className="heading-sm">
            {t('compare.title', { count: ranked.length })}
          </h2>
          <button ref={closeRef} type="button" onClick={onClose} className="min-h-[44px] px-2 text-[15px] underline underline-offset-4">
            {t('common.close')}
          </button>
        </div>
        <div className="flex flex-col gap-3 p-5">
          {variantLabel ? (
            <p className="text-[14px] text-soft" data-testid="compare-offers-variant">
              {variantLabel}
            </p>
          ) : null}
          {ranked.map((offer, index) => {
            const price = getOfferPrice(offer.calculated_price);
            const buyable = isPurchasable(offer);
            const stock = getOfferStock(offer);
            const shop = offer.seller as { name?: string; handle?: string } | undefined;
            return (
              <div key={offer.id} className="flex items-center justify-between gap-4 border border-line p-4" data-testid="compare-offer-row" data-offer-id={offer.id}>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-medium">
                    {shop?.handle ? (
                      <Link href={`/${locale}/sellers/${shop.handle}`} className="hover:underline underline-offset-4">
                        {shop?.name || t('common.shop')}
                      </Link>
                    ) : (
                      shop?.name || t('common.shop')
                    )}
                  </p>
                  <p className="text-[13px] text-soft">
                    {buyable ? (index === 0 ? t('compare.lowest') : t('compare.inStock')) : t('product.soldOut')}
                    {buyable && stock > 0 && stock < 6 ? `, ${t('compare.left', { n: stock })}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <span className="text-right tabular-nums" data-testid="compare-offer-price">
                    {price.amount !== null ? (
                      <>
                        <span className={price.onSale ? 'price text-sale' : 'price'}>{formatMoney(price.amount, price.currency)}</span>
                        {price.originalAmount ? (
                          <span className="ml-2 text-[13px] text-soft line-through">{formatMoney(price.originalAmount, price.currency)}</span>
                        ) : null}
                      </>
                    ) : (
                      t('product.notAvailable')
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAdd(offer)}
                    disabled={!buyable}
                    className="btn btn-primary px-4 disabled:bg-line disabled:text-soft"
                    data-testid="compare-offer-add-to-cart"
                  >
                    {t('product.addToBag')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
