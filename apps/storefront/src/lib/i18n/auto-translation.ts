import 'server-only';

import { createHash } from 'node:crypto';

import { langOf } from './locale';

type Product = { description?: string | null; metadata?: Record<string, unknown> | null } | null | undefined;

/** Same fingerprint the API stores (packages/api/src/lib/translate/text.ts): sha256 of the trimmed text, first 16 hex characters. */
const hash = (s: string) => createHash('sha256').update(s.trim()).digest('hex').slice(0, 16);

export type AutoTranslatedDescription = {
  /** Language of the shop's own text. */
  from: 'en' | 'tr';
  /** Language of the shown (translated) text. */
  to: 'en' | 'tr';
  /** The shop's own description, as written. */
  original: string;
  /** The auto-translated description shown on this page. */
  translated: string;
};

/**
 * Set when the description shown on this page was written by auto-translation and the shop has not corrected it.
 * Human text (sample products, anything without a `translation` record, or a field the shop edited) returns null: no note.
 * The edit check is done twice: the API's `description_edited` flag, and the hash of the text that is on the page now.
 */
export function autoTranslatedDescription(product: Product, locale: string | null | undefined): AutoTranslatedDescription | null {
  const rec = product?.metadata?.translation as
    | { auto?: unknown; source?: unknown; description_edited?: unknown; desc_out_hash?: unknown }
    | undefined;
  if (!rec || typeof rec !== 'object' || rec.auto !== true) return null;
  if (rec.source !== 'en' && rec.source !== 'tr') return null;
  const to = rec.source === 'en' ? 'tr' : 'en';
  if ((langOf(locale) === 'tr' ? 'tr' : 'en') !== to) return null;
  if (rec.description_edited === true || typeof rec.desc_out_hash !== 'string') return null;
  const shown = product?.metadata?.[`description_${to}`];
  const original = product?.description;
  if (typeof shown !== 'string' || !shown.trim() || typeof original !== 'string' || !original.trim()) return null;
  if (hash(shown) !== rec.desc_out_hash) return null;
  return { from: rec.source, to, original, translated: shown };
}
