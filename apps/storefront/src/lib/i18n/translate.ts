import { langOf, intlLocaleOf } from './locale';
import type { en } from './messages/en';

export type MessageKey = keyof typeof en;
/** Base key of a plural pair: `x` where `x_one` and `x_other` both exist. */
export type PluralKey = Extract<MessageKey, `${string}_one`> extends `${infer B}_one` ? B : never;
export type Vars = Record<string, string | number | null | undefined>;
export type Dict = Record<MessageKey, string>;

const fill = (s: string, vars?: Vars) =>
  vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined || vars[k] === null ? m : String(vars[k]))) : s;

export type Translator = {
  locale: string;
  lang: string;
  t: (key: MessageKey, vars?: Vars) => string;
  /** Plural: picks `${key}_one` or `${key}_other` by the language's rules; `{count}` is filled in. */
  tn: (key: PluralKey, count: number, vars?: Vars) => string;
  date: (value: string | number | Date, opts?: Intl.DateTimeFormatOptions) => string;
  /** Case-insensitive, accent-aware comparison for sorting words in this language. */
  compare: (a: string, b: string) => number;
  lower: (s: string) => string;
};

export function makeTranslator(locale: string, dict: Dict): Translator {
  const lang = langOf(locale);
  const rules = new Intl.PluralRules(lang === 'tr' ? 'tr' : 'en-GB');
  const intl = intlLocaleOf(locale);
  const t = (key: MessageKey, vars?: Vars) => fill(dict[key] ?? key, vars);
  return {
    locale,
    lang,
    t,
    tn: (key, count, vars) => {
      const form = rules.select(count) === 'one' ? 'one' : 'other';
      const k = `${key}_${form}` as MessageKey;
      return fill(dict[k] ?? k, { count, ...vars });
    },
    date: (value, opts = { dateStyle: 'long' }) =>
      new Intl.DateTimeFormat(intl, { timeZone: 'Europe/London', ...opts }).format(new Date(value)),
    compare: (a, b) => a.localeCompare(b, intl),
    lower: (s) => s.toLocaleLowerCase(intl)
  };
}
