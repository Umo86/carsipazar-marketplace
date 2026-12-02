'use client';

import { ReactNode, useMemo, useState } from 'react';

import { HttpTypes } from '@medusajs/types';
import { SellerDTO } from '@mercurjs/types';
import Link from 'next/link';

import { Chat } from '@/components/organisms/Chat/Chat';
import { CompareOffersModal } from '@/components/organisms/CompareOffersModal/CompareOffersModal';
import { useCartContext } from '@/components/providers';
import { useCartDrawer } from '@/components/providers/Cart/drawer';
import { MinusThinIcon, PlusIcon } from '@/icons';
import {
  StoreOffer,
  getBuyboxWinner,
  getOfferStock,
  getVariantOffers,
  isPurchasable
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

const startingSelection = (product: HttpTypes.StoreProduct, offers: StoreOffer[]): Selection => {
  const variants = product.variants ?? [];
  const options = optionChoices(product);
  // Address first (shared links), then the cheapest buyable variant, then the first variant.
  let fromUrl: Selection = {};
  if (typeof window !== 'undefined') {
    const sp = new URLSearchParams(window.location.search);
    for (const o of options) {
      const v = sp.get(o.key);
      if (v && o.values.includes(v)) fromUrl[o.key] = v;
    }
  }
  if (Object.keys(fromUrl).length && findVariant(product, fromUrl)) {
    const match = findVariant(product, fromUrl)!;
    return { ...variantSelection(match), ...fromUrl };
  }
  fromUrl = {};
  const buyable = variants
    .map((variant) => ({ variant, winner: getBuyboxWinner(getVariantOffers(offers, variant.id)) }))
    .filter((entry) => entry.winner && isPurchasable(entry.winner))
    .sort((a, b) => (a.winner!.calculated_price?.calculated_amount ?? 0) - (b.winner!.calculated_price?.calculated_amount ?? 0));
  const pick = buyable[0]?.variant ?? variants[0];
  return pick ? variantSelection(pick) : {};
};

export function ProductBuy({ product, offers, locale, user, children }: Props) {
  const { addToCart, cart, isAddingItem } = useCartContext();
  const { openDrawer } = useCartDrawer();
  const options = useMemo(() => optionChoices(product), [product]);
  const [selection, setSelection] = useState<Selection>(() => startingSelection(product, offers));
  const [quantity, setQuantity] = useState(1);
  const [compareOpen, setCompareOpen] = useState(false);

  const variant = findVariant(product, selection) ?? product.variants?.[0];
  const variantOffers = variant ? getVariantOffers(offers, variant.id) : [];
  const winner = getBuyboxWinner(variantOffers);
  const stock = winner ? getOfferStock(winner) : 0;
  const offerPrice = winner ? getOfferPrice(winner.calculated_price) : null;
  const fallback = readCalc(variant?.calculated_price as never);
  const amount = offerPrice?.amount ?? fallback?.amount ?? null;
  const original = offerPrice?.amount !== null && offerPrice?.amount !== undefined ? offerPrice.originalAmount : fallback && fallback.original > fallback.amount ? fallback.original : null;
  const currency = offerPrice?.currency ?? fallback?.currency ?? 'GBP';
  const seller = winner?.seller as (SellerDTO & { handle?: string }) | undefined;

  const inBag = cart?.items?.find((item) => item.metadata?.offer_id === winner?.id)?.quantity ?? 0;
  const canBuy = !!winner && isPurchasable(winner) && inBag < stock;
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
    setQuantity(1);
    const url = new URL(window.location.href);
    for (const [k, v] of Object.entries(next)) url.searchParams.set(k, v);
    window.history.replaceState(null, '', url);
  };

  const handleAdd = async () => {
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
      toast.error({ title: 'Could not add to bag', description: 'This item may have just sold out.' });
    }
  };

  const label = !variant ? 'Not available' : !winner || !isPurchasable(winner) ? 'Sold out' : inBag >= stock ? 'All of them are in your bag' : 'Add to bag';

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
        {product.title}
      </h1>

      <div className="mt-3 flex flex-wrap items-baseline gap-x-3" data-testid="product-price-container">
        {amount !== null ? (
          original ? (
            <>
              <span className="text-[20px] font-semibold text-sale tabular-nums" data-testid="product-price-current">
                <span className="sr-only">Now </span>
                {formatMoney(amount, currency)}
              </span>
              <span className="text-[15px] text-soft line-through tabular-nums" data-testid="product-price-original">
                <span className="sr-only">Was </span>
                {formatMoney(original, currency)}
              </span>
              <span className="bg-sale px-2 py-0.5 text-[12px] leading-5 text-paper" data-testid="product-sale-badge">
                Sale
              </span>
            </>
          ) : (
            <span className="text-[20px] font-semibold tabular-nums" data-testid="product-price-current">
              {formatMoney(amount, currency)}
            </span>
          )
        ) : (
          <span className="text-soft" data-testid="product-price-unavailable">
            Price not available
          </span>
        )}
      </div>

      {options.length ? (
        <div className="mt-6 flex flex-col gap-5" data-testid="product-variants">
          {options.map((option) => {
            const isColour = option.key === 'color' || option.key === 'colour';
            const showLabel = option.key === 'color' ? 'Colour' : option.title;
            if (option.values.length === 1 && option.key !== 'size') {
              return (
                <p key={option.key} className="text-[14px]" data-testid={`product-variant-${option.key}`}>
                  <span className="text-soft">{showLabel}: </span>
                  <span className="font-medium" data-testid={`product-variant-selected-${option.key}`}>{option.values[0]}</span>
                </p>
              );
            }
            return (
              <fieldset key={option.key} data-testid={`product-variant-${option.key}`}>
                <legend className="mb-2 text-[14px]">
                  <span className="text-soft">{showLabel}: </span>
                  <span className="font-medium" data-testid={`product-variant-selected-${option.key}`}>
                    {selection[option.key]}
                  </span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {option.values.map((value) => {
                    const selected = selection[option.key] === value;
                    const available = isOptionAvailable(product, offers, selection, option.key, value);
                    const hex = isColour ? colourHex(value) : null;
                    return (
                      <label key={value} className="relative" title={available ? undefined : `${value}: sold out`}>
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
                            {value}
                          </span>
                        ) : (
                          <span
                            className={cn(
                              'flex h-11 min-w-[44px] cursor-pointer items-center justify-center border px-3 text-[14px] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:cursor-not-allowed peer-disabled:border-line peer-disabled:text-soft/60 peer-disabled:line-through',
                              selected ? 'border-ink bg-ink text-paper' : 'border-line-strong hover:border-ink'
                            )}
                          >
                            {value}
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
          Quantity
        </span>
        <div role="group" aria-labelledby="qty-label" className="flex items-center border border-line-strong" data-testid="product-quantity-picker">
          <button
            type="button"
            aria-label="Decrease quantity"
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
            aria-label="Increase quantity"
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
        disabled={!canBuy || isAddingItem}
        className="btn btn-primary mt-4 w-full disabled:cursor-not-allowed disabled:bg-line disabled:text-soft"
        data-testid="product-add-to-cart-button"
      >
        {isAddingItem ? 'Adding' : label}
      </button>

      {otherOffers > 0 ? (
        <button
          type="button"
          onClick={() => setCompareOpen(true)}
          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center border border-ink px-4 text-[15px] hover:bg-mist"
          data-testid="compare-offers-button"
        >
          {`Compare ${otherOffers === 1 ? 'the other shop' : `${otherOffers} other shops`} selling this`}
        </button>
      ) : null}
      {compareOpen ? (
        <CompareOffersModal offers={variantOffers} locale={locale} variantLabel={variant?.title || undefined} onClose={() => setCompareOpen(false)} />
      ) : null}

      {seller?.name ? (
        <div className="mt-6 border border-line p-4" data-testid="sold-by">
          <p className="text-[14px] text-soft">Sold and sent by</p>
          <p className="mt-0.5 text-[17px] font-medium" data-testid="sold-by-name">
            {seller.name}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Link href={`/${locale}/sellers/${seller.handle}`} className="text-[14px] underline underline-offset-4" data-testid="sold-by-link">
              View shop
            </Link>
            {user ? <Chat user={user} seller={seller} product={product} variant="tonal" buttonClassNames="min-h-[44px]" /> : null}
          </div>
        </div>
      ) : null}

      <div className="mt-6">{children}</div>
    </div>
  );
}
