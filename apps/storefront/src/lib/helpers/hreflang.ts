import { DEFAULT_LOCALE, LOCALE_CODES, SITE_LOCALES, htmlLangOf } from "@/lib/i18n/locale"

/** BCP 47 tag for a site locale (gb -> en-GB, tr -> tr). */
export const toHreflang = (locale: string): string => htmlLangOf(locale)

type HreflangAlternates = {
  canonical: string
  languages: Record<string, string>
}

/**
 * Self canonical plus hreflang alternates for every site locale and x-default (the English page).
 * `locales` is accepted for older callers and ignored: the languages come from SITE_LOCALES.
 */
export const buildHreflangAlternates = ({
  baseUrl,
  path,
  locale,
}: {
  baseUrl: string
  // Path after the locale segment, starting with "/" (empty string for home).
  path: string
  locale: string
  locales?: string[]
}): HreflangAlternates => {
  const languages: Record<string, string> = {}
  for (const code of LOCALE_CODES) {
    languages[SITE_LOCALES[code].htmlLang] = `${baseUrl}/${code}${path}`
  }
  languages["x-default"] = `${baseUrl}/${DEFAULT_LOCALE}${path}`
  return { canonical: `${baseUrl}/${locale}${path}`, languages }
}
