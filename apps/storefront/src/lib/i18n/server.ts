import { langOf } from './locale';
import { en } from './messages/en';
import { tr } from './messages/tr';
import { makeTranslator, type Dict, type Translator } from './translate';

const DICTS: Record<string, Dict> = { en, tr };
export const dictFor = (locale: string | null | undefined): Dict => DICTS[langOf(locale)] ?? en;

const cache = new Map<string, Translator>();

/** Server-side translator for a site locale (gb, tr). Dictionaries are static, so this is synchronous. */
export function getMessages(locale: string): Translator {
  let t = cache.get(locale);
  if (!t) {
    t = makeTranslator(locale, dictFor(locale));
    cache.set(locale, t);
  }
  return t;
}
