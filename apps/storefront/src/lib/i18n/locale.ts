/**
 * The ONLY module that knows how the first URL segment maps to language and country.
 *
 * The first segment of every storefront URL is a SITE LOCALE, not a country:
 *   gb = English, tr = Turkish. Both serve the United Kingdom region (GBP, UK delivery).
 * Anything that needs a Medusa region / country code must go through countryOf(locale).
 * To add a language: add an entry here, add messages/<lang>.ts and register it in messages/index.ts.
 */
export const SITE_LOCALES = {
  gb: { lang: 'en', htmlLang: 'en-GB', country: 'gb', label: 'English' },
  tr: { lang: 'tr', htmlLang: 'tr', country: 'gb', label: 'Türkçe' }
} as const;

export type SiteLocale = keyof typeof SITE_LOCALES;
export type Lang = (typeof SITE_LOCALES)[SiteLocale]['lang'];

/** Locale that `/` and unknown first segments resolve to. */
export const DEFAULT_LOCALE: SiteLocale = 'gb';

/** Region country used when no locale is known (env override kept for the existing deployment). */
export const DEFAULT_COUNTRY: string = process.env.NEXT_PUBLIC_DEFAULT_REGION || SITE_LOCALES[DEFAULT_LOCALE].country;

export const LOCALE_CODES = Object.keys(SITE_LOCALES) as SiteLocale[];

export const isSiteLocale = (x: unknown): x is SiteLocale =>
  typeof x === 'string' && Object.prototype.hasOwnProperty.call(SITE_LOCALES, x);

/** Medusa country code (and so region) for a site locale. Unknown values are passed through unchanged. */
export const countryOf = (locale: string | null | undefined): string =>
  isSiteLocale(locale) ? SITE_LOCALES[locale].country : locale || DEFAULT_COUNTRY;

export const langOf = (locale: string | null | undefined): Lang => (isSiteLocale(locale) ? SITE_LOCALES[locale].lang : 'en');

export const htmlLangOf = (locale: string | null | undefined): string =>
  isSiteLocale(locale) ? SITE_LOCALES[locale].htmlLang : SITE_LOCALES[DEFAULT_LOCALE].htmlLang;

export const otherLocales = (locale: string | null | undefined): SiteLocale[] => LOCALE_CODES.filter((l) => l !== locale);

/** "cart" lang for e-mails and metadata.lang */
export const cartLangOf = (locale: string | null | undefined): 'en' | 'tr' => (langOf(locale) === 'tr' ? 'tr' : 'en');

/** Locale for Stripe Elements (card field texts and errors). */
export const stripeLocaleOf = (locale: string | null | undefined): 'tr' | 'en-GB' => (langOf(locale) === 'tr' ? 'tr' : 'en-GB');

/** Locale for Intl formatting of dates and sorting (never for prices: money is always en-GB). */
export const intlLocaleOf = (locale: string | null | undefined): string => (langOf(locale) === 'tr' ? 'tr-TR' : 'en-GB');

/** A same-site path from ?next= ("/user/orders") with the visitor's locale in front, unless it already has one. */
export const withLocale = (path: string, locale: string): string =>
  new RegExp(`^/(${LOCALE_CODES.join('|')})(/|\\?|$)`, 'i').test(path) ? path : `/${locale}${path === '/' ? '' : path}`;
