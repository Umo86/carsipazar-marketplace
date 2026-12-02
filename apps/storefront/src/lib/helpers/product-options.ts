import { HttpTypes } from '@medusajs/types';

import { StoreOffer, getVariantOffers, isPurchasable } from '@/lib/helpers/buybox';

export type OptionChoice = { title: string; key: string; values: string[] };

/** Option name (lower case) -> chosen value, e.g. { size: "M", color: "Black" }. */
export type Selection = Record<string, string>;

export const optionKey = (title: string) => title.trim().toLowerCase();

export const variantSelection = (variant: HttpTypes.StoreProductVariant): Selection =>
  Object.fromEntries((variant.options ?? []).map((o) => [optionKey(o.option?.title ?? ''), o.value]));

export const optionChoices = (product: HttpTypes.StoreProduct): OptionChoice[] =>
  (product.options ?? [])
    .map((option) => {
      const seen = new Set<string>();
      for (const value of option.values ?? []) if (value.value) seen.add(value.value);
      // Some responses omit option.values; read them from the variants instead.
      if (!seen.size) {
        for (const variant of product.variants ?? [])
          for (const o of variant.options ?? []) if (o.option?.title === option.title) seen.add(o.value);
      }
      return { title: option.title, key: optionKey(option.title), values: [...seen] };
    })
    .filter((choice) => choice.values.length > 0);

export const findVariant = (product: HttpTypes.StoreProduct, selection: Selection) =>
  (product.variants ?? []).find((variant) => {
    const own = variantSelection(variant);
    return Object.entries(selection).every(([key, value]) => own[key] === undefined || own[key] === value);
  });

/** True when some variant that fits the other chosen options, with this value, can be bought now. */
export const isOptionAvailable = (
  product: HttpTypes.StoreProduct,
  offers: StoreOffer[],
  selection: Selection,
  key: string,
  value: string
) =>
  (product.variants ?? []).some((variant) => {
    const own = variantSelection(variant);
    if (own[key] !== value) return false;
    for (const [k, v] of Object.entries(selection)) if (k !== key && own[k] !== undefined && own[k] !== v) return false;
    return getVariantOffers(offers, variant.id).some(isPurchasable);
  });
