"use client"

import { createContext, PropsWithChildren, useContext, useMemo } from "react"

import { DEFAULT_LOCALE } from "@/lib/i18n/locale"
import { makeTranslator, type Dict, type Translator } from "@/lib/i18n/translate"

type Ctx = { locale: string; t: Translator }
const LocaleContext = createContext<Ctx | null>(null)

/**
 * Provides the site locale ("gb" | "tr") and the active language's messages to client components.
 * Only the active language's dictionary is sent to the browser (as a prop from the server layout).
 */
export function LocaleProvider({ children, locale, messages }: PropsWithChildren<{ locale: string; messages: Dict }>) {
  const value = useMemo(() => ({ locale, t: makeTranslator(locale, messages) }), [locale, messages])
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

// Reading the locale from the [locale] layout instead of useParams() keeps links
// out of Suspense, so they render in every route's static shell.
export function useLocale() {
  return useContext(LocaleContext)?.locale || DEFAULT_LOCALE
}

/** Translator for client components: const { t, tn } = useT() */
export function useT(): Translator {
  const ctx = useContext(LocaleContext)
  if (!ctx) throw new Error("useT must be used inside LocaleProvider")
  return ctx.t
}
