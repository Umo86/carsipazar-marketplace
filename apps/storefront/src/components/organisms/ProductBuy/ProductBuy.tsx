'use client';

import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import { HttpTypes } from '@medusajs/types';
import { SellerDTO } from '@mercurjs/types';
import Link from 'next/link';

import { Chat } from '@/components/organisms/Chat/Chat';
import { CompareOffersModal } from '@/components/organisms/CompareOffersModal/CompareOffersModal';
import { useCartContext } from '@/components/providers';
import { useCartDrawer } from '@/components/providers/Cart/drawer';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { facetLabel, facetValue } from '@/lib/i18n/catalogue';
import { localTitle } from '@/lib/i18n/local-text';
import { MinusThinIcon, PlusIcon } from '@/icons';
import {
  StoreOffer,
  getBuyboxWinner,
  getOfferStock,
  getVariantOffers,
  isPurchasable,
  rankOffers
} from '@/lib/helpers/buybox';
import { colourHex, isMultiColour } from '@/lib/helpers/colours';
import { formatMoney, getOfferPrice, readCalc } from '@/lib/helpers/get-card-price';
import {
  Selection,
  findVariant,
  isOptionAvailable,
  optionChoices,
  variantSelection
} from '@/lib/helpers/product-options';
import { toast } from '@/lib/helpers/toast';
import { cn } from '@/lib/utils';

type Props = {
  product: HttpTypes.StoreProduct;
  offers: StoreOffer[];
  locale: string;
  user: HttpTypes.StoreCustomer | null;
  /** Server-rendered accordions shown under the buy box. */
  children?: ReactNode;
};

/** Options with exactly one value ("One size") are chosen for the shopper; the rest start empty. */
const startingSelection = (options: ReturnType<typeof optionChoices>): Selection =>
  Object.fromEntries(options.filter((o) => o.values.length === 1).map((o) => [o.key, o.values[0]]));


export function ProductBuy({ product, offers, locale, user, children }: Props) {
  const { t, tn, lower } = useT();
  const shown = (key: string, value: string) => facetValue(locale, key, value);
  const { addToCart, cart, isAddingItem } = useCartContext();
  const { openDrawer } = useCartDrawer();
  const options = useMemo(() => optionChoices(product), [product]);
  const [selection, setSelection] = useState<Selection>(() => startingSelection(optionChoices(product)));
  const [offerId, setOfferId] = useState<string | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [compareOpen, setCompareOpen] = useState(false);
  const fieldsets = useRef<Record<string, HTMLFieldSetElement | null>>({});

  // A shared address restores the chosen options and shop. Read after mount so the first render matches the server.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const fromUrl: Selection = {};
    for (const o of options) {
      const v = sp.get(o.key);
      if (v && o.values.includes(v)) fromUrl[o.key] = v;
    }
    const wanted = sp.get('offer');
    const offer = wanted ? offers.find((o) => o.id === wanted) : undefined;
    const offerVariant = offer ? (product.variants ?? []).find((v) => v.id === offer.variant_id) : undefined;
    if (offerVariant) {
      setSelection((s) => ({ ...s, ...variantSelection(offerVariant), ...fromUrl }));
      setOfferId(offer!.id);
    } else if (Object.keys(fromUrl).length) {
      const match = findVariant(product, fromUrl);
      setSelection((s) => ({ ...s, ...(match ? variantSelection(match) : {}), ...fromUrl }));
    }
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const complete = options.every((o) => selection[o.key]);
  const variant = !options.length ? product.variants?.[0] : complete ? findVariant(product, selection) : undefined;
  const variantOffers = variant ? getVariantOffers(offers, variant.id) : [];
  const winner = variantOffers.find((o) => o.id === offerId) ?? getBuyboxWinner(variantOffers);

  // Before every option is chosen, show the lowest price over all shops with "From" when prices differ.
  const allRanked = rankOffers(offers).filter((o) => o.calculated_price?.calculated_amount !== undefined && o.calculated_price?.calculated_amount !== null);
  const cheapest = allRanked[0];
  const spread = new Set(allRanked.map((o) => o.calculated_price?.calculated_amount)).size > 1;
  const showFrom = !variant && spread;
  const stock = winner ? getOfferStock(winner) : 0;
  const offerPrice = winner ? getOfferPrice(winner.calculated_price) : !variant && cheapest ? getOfferPrice(cheapest.calculated_price) : null;
  const fallback = readCalc(variant?.calculated_price as never);
  const amount = offerPrice?.amount ?? fallback?.amount ?? null;
  const original = offerPrice?.amount !== null && offerPrice?.amount !== undefined ? offerPrice.originalAmount : fallback && fallback.original > fallback.amount ? fallback.original : null;
  const currency = offerPrice?.currency ?? fallback?.currency ?? 'GBP';
  const seller = (winner ?? (!variant ? cheapest : undefined))?.seller as (SellerDTO & { handle?: string }) | undefined;

  const inBag = cart?.items?.find((item) => item.metadata?.offer_id === winner?.id)?.quantity ?? 0;
  const canBuy = !!winner && isPurchasable(winner) && inBag < stock;
  const needsChoice = !variant && options.length > 0;
  const maxQuantity = Math.max(1, Math.min(99, stock - inBag));
  const chosenQuantity = Math.min(quantity, maxQuantity);
  const otherOffers = Math.max(variantOffers.length - 1, 0);

  const choose = (key: string, value: string) => {
    let next: Selection = { ...selection, [key]: value };
    if (!findVariant(product, next) || !isOptionAvailable(product, offers, next, key, value)) {
      // Keep the new value and move the other options to the nearest combination that exists.
      const candidate =
        (product.variants ?? []).find((v) => {
          const own = variantSelection(v);
          return own[key] === value && getVariantOffers(offers, v.id).some(isPurchasable);
        }) ?? (product.variants ?? []).find((v) => variantSelection(v)[key] === value);
      if (candidate) next = variantSelection(candidate);
    }
    setSelection(next);
    setMissing([]);
    setQuantity(1);
    const url = new URL(window.location.href);
    for (const [k, v] of Object.entries(next)) url.searchParams.set(k, v);
    window.history.replaceState(null, '', url);
  };

  const handleAdd = async () => {
    if (needsChoice) {
      const todo = options.filter((o) => !selection[o.key]);
      setMissing(todo.map((o) => o.key));
      fieldsets.current[todo[0].key]?.querySelector<HTMLInputElement>('input')?.focus();
      return;
    }
    if (!winner || !variant || !canBuy) return;
    const total = winner.calculated_price?.calculated_amount ?? 0;
    const subtotal = winner.calculated_price?.calculated_amount_without_tax ?? total;
    openDrawer();
    setQuantity(1);
    try {
      await addToCart({
        offerId: winner.id,
        quantity: chosenQuantity,
        countryCode: locale,
        optimisticItem: {
          currencyCode: currency.toLowerCase(),
          item: {
            thumbnail: product.thumbnail || '',
            product_title: product.title,
            product: { id: product.id, title: product.title, metadata: product.metadata } as never,
            quantity: chosenQuantity,
            subtotal: subtotal * chosenQuantity,
            total: total * chosenQuantity,
            tax_total: (total - subtotal) * chosenQuantity,
            variant_id: variant.id,
            product_id: product.id,
            variant,
            metadata: { offer_id: winner.id }
          }
        }
      });
    } catch {
      toast.error({ title: t('product.addFailed'), description: t('product.addFailedText') });
    }
  };

  const label = needsChoice ? t('product.addToBag') : !variant ? t('product.notAvailable') : !winner || !isPurchasable(winner) ? t('product.soldOut') : inBag >= stock ? t('product.allInBag') : t('product.addToBag');

  return (
    <div data-testid="product-buy">
      {seller?.name ? (
        <p className="mb-1 text-[14px]">
          <Link href={`/${locale}/sellers/${seller.handle}`} className="text-soft underline-offset-4 hover:text-ink hover:underline" data-testid="product-shop-link">
            {seller.name}
          </Link>
        </p>
      ) : null}
      <h1 className="heading-md" data-testid="product-title">
        {localTitle(product, locale)}
      </h1>

      <div className="mt-3 flex flex-wrap items-baseline gap-x-3" data-testid="product-price-container">
        {amount !== null ? (
          original ? (
            <>
              <span className="text-[20px] font-semibold text-sale tabular-nums" data-testid="product-price-current">
                <span className="sr-only">{t('product.now')} </span>
                {showFrom ? `${t('product.from')} ` : ''}
                {formatMoney(amount, currency)}
              </span>
              <span className="text-[15px] text-soft line-through tabular-nums" data-testid="product-price-original">
                <span className="sr-only">{t('product.was')} </span>
                {formatMoney(original, currency)}
              </span>
              <span className="bg-sale px-2 py-0.5 text-[12px] leading-5 text-paper" data-testid="product-sale-badge">
                {t('nav.sale')}
              </span>
            </>
          ) : (
            <span className="text-[20px] font-semibold tabular-nums" data-testid="product-price-current">
              {showFrom ? <span className="font-normal text-soft">{t('product.from')} </span> : null}
              {formatMoney(amount, currency)}
            </span>
          )
        ) : (
          <span className="text-soft" data-testid="product-price-unavailable">
            {t('product.priceUnavailable')}
          </span>
        )}
      </div>

      {options.length ? (
        <div className="mt-6 flex flex-col gap-5" data-testid="product-variants">
          {options.map((option) => {
            const isColour = option.key === 'color' || option.key === 'colour';
            const showLabel = facetLabel(locale, option.key === 'color' ? 'Color' : option.title);
            if (option.values.length === 1) {
              return (
                <p key={option.key} className="text-[14px]" data-testid={`product-variant-${option.key}`}>
                  <span className="text-soft">{showLabel}: </span>
                  <span className="font-medium" data-testid={`product-variant-selected-${option.key}`}>{shown(option.key, option.values[0])}</span>
                </p>
              );
            }
            return (
              <fieldset
                key={option.key}
                ref={(el) => {
                  fieldsets.current[option.key] = el;
                }}
                aria-describedby={missing.includes(option.key) ? `choose-${option.key}` : undefined}
                data-testid={`product-variant-${option.key}`}
              >
                <legend className="mb-2 text-[14px]">
                  <span className="text-soft">{showLabel}: </span>
                  <span className="font-medium" data-testid={`product-variant-selected-${option.key}`}>
                    {selection[option.key] ? shown(option.key, selection[option.key]) : ''}
                  </span>
                </legend>
                {missing.includes(option.key) ? (
                  <p id={`choose-${option.key}`} role="alert" className="mb-2 text-[14px] text-sale" data-testid={`product-choose-${option.key}`}>
                    {t('product.chooseOption', { label: lower(showLabel) })}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  {option.values.map((value) => {
                    const selected = selection[option.key] === value;
                    const available = isOptionAvailable(product, offers, selection, option.key, value);
                    const hex = isColour ? colourHex(value) : null;
                    return (
                      <label key={value} className="relative" title={available ? undefined : t('product.optionSoldOut', { value: shown(option.key, value) })}>
                        <input
                          type="radio"
                          name={`option-${option.key}`}
                          value={value}
                          checked={selected}
                          disabled={!available && !selected}
                          onChange={() => choose(option.key, value)}
                          className="peer sr-only"
                          data-testid={`product-variant-chip-${option.key}-${value.toLowerCase().replace(/\s+/g, '-')}`}
                        />
                        {isColour ? (
                          <span
                            className={cn(
                              'flex h-11 min-w-[44px] cursor-pointer items-center gap-2 border px-3 text-[14px] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:cursor-not-allowed peer-disabled:text-soft peer-disabled:line-through',
                              selected ? 'border-ink' : 'border-line-strong hover:border-ink'
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className="h-5 w-5 shrink-0 rounded-full border border-line-strong"
                              style={hex ? { backgroundColor: hex } : undefined}
                            >
                              {isMultiColour(value) ? <span className="multi-gradient block h-full w-full rounded-full" /> : null}
                            </span>
                            {shown(option.key, value)}
                          </span>
                        ) : (
                          <span
                            className={cn(
                              'flex h-11 min-w-[44px] cursor-pointer items-center justify-center border px-3 text-[14px] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:cursor-not-allowed peer-disabled:border-line peer-disabled:text-soft/60 peer-disabled:line-through',
                              selected ? 'border-ink bg-ink text-paper' : 'border-line-strong hover:border-ink'
                            )}
                          >
                            {shown(option.key, value)}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
      ) : null}

      <div className="mt-6 flex items-center gap-3">
        <span className="text-[14px] text-soft" id="qty-label">
          {t('bag.quantity')}
        </span>
        <div role="group" aria-labelledby="qty-label" className="flex items-center border border-line-strong" data-testid="product-quantity-picker">
          <button
            type="button"
            aria-label={t('bag.decrease')}
            className="flex h-11 w-11 items-center justify-center disabled:text-soft/50"
            disabled={!canBuy || chosenQuantity <= 1}
            onClick={() => setQuantity(Math.max(1, chosenQuantity - 1))}
            data-testid="product-quantity-decrease"
          >
            <MinusThinIcon size={16} />
          </button>
          <span aria-live="polite" role="status" className="w-10 text-center text-[15px] tabular-nums" data-testid="product-quantity-value">
            {chosenQuantity}
          </span>
          <button
            type="button"
            aria-label={t('bag.increase')}
            className="flex h-11 w-11 items-center justify-center disabled:text-soft/50"
            disabled={!canBuy || chosenQuantity >= maxQuantity}
            onClick={() => setQuantity(Math.min(maxQuantity, chosenQuantity + 1))}
            data-testid="product-quantity-increase"
          >
            <PlusIcon size={16} />
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={handleAdd}
        disabled={(!needsChoice && !canBuy) || isAddingItem}
        className="btn btn-primary mt-4 w-full disabled:cursor-not-allowed disabled:bg-line disabled:text-soft"
        data-testid="product-add-to-cart-button"
      >
        {isAddingItem ? t('product.adding') : label}
      </button>

      {otherOffers > 0 ? (
        <button
          type="button"
          onClick={() => setCompareOpen(true)}
          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center border border-ink px-4 text-[15px] hover:bg-mist"
          data-testid="compare-offers-button"
        >
          {tn('product.compare', otherOffers)}
        </button>
      ) : null}
      {compareOpen ? (
        <CompareOffersModal offers={variantOffers} locale={locale} variantLabel={variant?.title || undefined} onClose={() => setCompareOpen(false)} />
      ) : null}

      {seller?.name ? (
        <div className="mt-6 border border-line p-4" data-testid="sold-by">
          <p className="text-[14px] text-soft">{t('product.soldAndSentBy')}</p>
          <p className="mt-0.5 text-[17px] font-medium" data-testid="sold-by-name">
            {seller.name}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Link href={`/${locale}/sellers/${seller.handle}`} className="inline-flex min-h-[44px] items-center text-[14px] underline underline-offset-4" data-testid="sold-by-link">
              {t('product.viewShop')}
            </Link>
            {user ? <Chat user={user} seller={seller} product={product} variant="tonal" buttonClassNames="min-h-[44px]" /> : null}
          </div>
        </div>
      ) : null}

      <div className="mt-6">{children}</div>
    </div>
  );
}
