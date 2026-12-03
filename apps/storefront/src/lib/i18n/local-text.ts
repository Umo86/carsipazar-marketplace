import { langOf } from './locale';

/**
 * Product and shop text in both site languages. The shop's own text is the normal database field (title, description).
 * The other language lives in metadata: Turkish text for English products in title_tr / description_tr (set by the catalogue
 * script for the sample shops, or by auto-translation), English text for products a shop wrote in Turkish in
 * title_en / description_en (auto-translation). Each page language uses its own key when present and falls back to the field.
 */
type WithMeta = { title?: string | null; description?: string | null; metadata?: Record<string, unknown> | null } | null | undefined;

const isTr = (locale: string | null | undefined) => langOf(locale) === 'tr';
/** Metadata key for the text of a page language: title_tr / title_en. */
const key = (base: 'title' | 'description', locale: string | null | undefined) => `${base}_${isTr(locale) ? 'tr' : 'en'}`;
const meta = (o: WithMeta, key: string): string | null => {
  const v = o?.metadata?.[key];
  return typeof v === 'string' && v.trim() ? v : null;
};

export const localTitle = (product: WithMeta, locale: string | null | undefined, fallback?: string | null): string =>
  meta(product, key('title', locale)) ?? product?.title ?? fallback ?? '';

export const localDescription = (product: WithMeta, locale: string | null | undefined): string | null =>
  meta(product, key('description', locale)) ?? product?.description ?? null;

export const localShopDescription = (shop: WithMeta, locale: string | null | undefined): string | null =>
  meta(shop, key('description', locale)) ?? shop?.description ?? null;

/** The page language's translated title and description as extra search text (empty when the product has none). */
export const translatedSearchText = (product: WithMeta, locale: string | null | undefined): { title: string; description: string } => ({
  title: meta(product, key('title', locale)) ?? '',
  description: meta(product, key('description', locale)) ?? ''
});

type Line = { product_title?: string | null; title?: string | null; product?: WithMeta; variant?: { product?: WithMeta } | null } | null | undefined;

/**
 * Title of a cart or order line. The line's own `product_title` is a snapshot of the shop's own title; the product's
 * metadata title for the page language (title_tr on /tr, title_en on /gb) is used when the line carries its product
 * (`*items.product`), else the snapshot.
 */
export const localLineTitle = (item: Line, locale: string | null | undefined): string => {
  const snapshot = item?.product_title ?? item?.title ?? '';
  return meta(item?.product ?? item?.variant?.product, key('title', locale)) ?? snapshot;
};
