import { langOf } from './locale';

/**
 * Turkish product and shop text. The English text is the normal database field; the Turkish text is stored by the
 * catalogue script on metadata.title_tr / metadata.description_tr (products) and metadata.description_tr (shops).
 * On /tr these helpers return it when present and fall back to the English field. /gb always gets the English field.
 */
type WithMeta = { title?: string | null; description?: string | null; metadata?: Record<string, unknown> | null } | null | undefined;

const isTr = (locale: string | null | undefined) => langOf(locale) === 'tr';
const meta = (o: WithMeta, key: string): string | null => {
  const v = o?.metadata?.[key];
  return typeof v === 'string' && v.trim() ? v : null;
};

export const localTitle = (product: WithMeta, locale: string | null | undefined, fallback?: string | null): string =>
  (isTr(locale) ? meta(product, 'title_tr') : null) ?? product?.title ?? fallback ?? '';

export const localDescription = (product: WithMeta, locale: string | null | undefined): string | null =>
  (isTr(locale) ? meta(product, 'description_tr') : null) ?? product?.description ?? null;

export const localShopDescription = (shop: WithMeta, locale: string | null | undefined): string | null =>
  (isTr(locale) ? meta(shop, 'description_tr') : null) ?? shop?.description ?? null;

/** Turkish title and description as search text (empty on /gb, or when the product has no Turkish text). */
export const turkishSearchText = (product: WithMeta, locale: string | null | undefined): { title: string; description: string } =>
  isTr(locale) ? { title: meta(product, 'title_tr') ?? '', description: meta(product, 'description_tr') ?? '' } : { title: '', description: '' };

type Line = { product_title?: string | null; title?: string | null; product?: WithMeta; variant?: { product?: WithMeta } | null } | null | undefined;

/**
 * Title of a cart or order line. The line's own `product_title` is a snapshot in English; on /tr the product's
 * metadata.title_tr is used when the line carries its product (`*items.product`), else the snapshot.
 */
export const localLineTitle = (item: Line, locale: string | null | undefined): string => {
  const snapshot = item?.product_title ?? item?.title ?? '';
  if (!isTr(locale)) return snapshot;
  return meta(item?.product ?? item?.variant?.product, 'title_tr') ?? snapshot;
};
