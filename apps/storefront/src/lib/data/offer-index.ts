import { cacheLife, cacheTag } from 'next/cache';

import { sdk } from '@/lib/client';
import type { CardPrice } from '@/lib/helpers/get-card-price';

import { CACHE_TAGS, cacheFailedRead } from './cache-tags';
import { DEFAULT_COUNTRY } from '@/lib/i18n/locale';
import { getRegion } from './regions';

/**
 * Every offer in the shop, in one lean list, kept in the server cache for a minute.
 * Prices on a card come from here: the current and the "was" amount are always read from the SAME offer.
 * (A product's variant-level calculated price mixes shops, so it must not be used for cards.)
 */
export type OfferLite = {
  id: string;
  productId: string;
  variantId: string;
  sellerId: string;
  shop: string;
  handle: string;
  amount: number | null;
  original: number | null;
  currency: string;
  stock: number;
};

export type CardInfo = {
  /** Shop shown on the card (the shop whose offer sets the price). */
  shop?: string;
  /** Set only on shop-scoped lists: the card links to the product with this offer chosen. */
  offerId?: string;
  price: CardPrice;
};

type Raw = {
  id: string;
  product_id: string;
  variant_id: string;
  seller_id: string;
  seller?: { name?: string; handle?: string };
  inventory_quantity?: number | null;
  calculated_price?: {
    calculated_amount?: number | null;
    original_amount?: number | null;
    calculated_amount_with_tax?: number | null;
    original_amount_with_tax?: number | null;
    currency_code?: string | null;
  } | null;
};

export const getOfferIndex = async (): Promise<{ byProduct: Record<string, OfferLite[]> }> => {
  'use cache';
  cacheLife({ stale: 30, revalidate: 60, expire: 600 });
  cacheTag(CACHE_TAGS.offers, CACHE_TAGS.sellers);

  const region = await getRegion(DEFAULT_COUNTRY);
  const byProduct: Record<string, OfferLite[]> = {};
  const limit = 500;
  for (let offset = 0; offset < 20000; offset += limit) {
    const res = await (
      sdk.store.offers.query({
        fields: '+seller.name,+seller.handle,+calculated_price,+inventory_quantity',
        region_id: region?.id,
        limit,
        offset,
        fetchOptions: { cache: 'no-store' }
      } as never) as unknown as Promise<{ offers: Raw[] }>
    ).catch(() => null);
    if (!res) {
      cacheFailedRead();
      break;
    }
    for (const o of res.offers) {
      const c = o.calculated_price;
      const amount = c?.calculated_amount_with_tax ?? c?.calculated_amount ?? null;
      const original = c?.original_amount_with_tax ?? c?.original_amount ?? amount;
      (byProduct[o.product_id] ??= []).push({
        id: o.id,
        productId: o.product_id,
        variantId: o.variant_id,
        sellerId: o.seller_id,
        shop: o.seller?.name ?? '',
        handle: o.seller?.handle ?? '',
        amount,
        original,
        currency: (c?.currency_code || 'GBP').toUpperCase(),
        stock: o.inventory_quantity ?? 0
      });
    }
    if (res.offers.length < limit) break;
  }
  return { byProduct };
};

const isReduced = (o: OfferLite) => o.amount !== null && o.original !== null && o.original > o.amount + 0.001;

/** The offers a card may use: one shop's only, or only the reduced ones, or all. */
export const scopeOffers = (offers: OfferLite[] | undefined, opts: { sellerId?: string; onlySale?: boolean } = {}) =>
  (offers ?? [])
    .filter((o) => o.amount !== null)
    .filter((o) => !opts.sellerId || o.sellerId === opts.sellerId)
    .filter((o) => !opts.onlySale || isReduced(o));

export const cheapestOffer = (offers: OfferLite[]): OfferLite | null => {
  const inStock = offers.filter((o) => o.stock > 0);
  const pool = inStock.length ? inStock : offers;
  return pool.reduce<OfferLite | null>((best, o) => (!best || (o.amount as number) < (best.amount as number) ? o : best), null);
};

/** Price for a card from a list of offers: both amounts come from the cheapest offer. */
export const priceFromOffers = (offers: OfferLite[]): CardPrice => {
  const best = cheapestOffer(offers);
  const soldOut = offers.length > 0 && offers.every((o) => o.stock <= 0);
  if (!best) {
    return { amount: null, originalAmount: null, onSale: false, isRange: false, currency: 'GBP', percentOff: null, soldOut };
  }
  const onSale = isReduced(best);
  return {
    amount: best.amount,
    originalAmount: onSale ? best.original : null,
    onSale,
    isRange: new Set(offers.map((o) => o.amount)).size > 1,
    currency: best.currency,
    percentOff: onSale ? Math.round((((best.original as number) - (best.amount as number)) / (best.original as number)) * 100) : null,
    soldOut
  };
};
