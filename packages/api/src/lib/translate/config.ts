// Auto-translation settings. Everything comes from environment variables; with no provider (or no key) the whole
// feature is OFF and every entry point returns without doing anything.
//   TRANSLATE_PROVIDER = anthropic | openai | fake      (fake = tests only: prefixes the text, no network)
//   ANTHROPIC_API_KEY / OPENAI_API_KEY                  (the one that matches the provider)
//   TRANSLATE_MODEL                                     (optional; overrides the default model of the provider)
//   TRANSLATE_DAILY_MAX                                 (optional; AI calls per 24 hours per process, default 500)
export type Provider = "anthropic" | "openai" | "fake"

export type TranslateConfig = { provider: Provider; apiKey: string; model: string }

// Defaults: the fast, cheap model of each provider (ids and prices checked on the providers' pages on 3 December 2026,
// see deploy/TRANSLATION-SETUP.md). Set TRANSLATE_MODEL if a provider renames or retires them.
export const DEFAULT_MODELS: Record<Provider, string> = {
  anthropic: "claude-haiku-5-5",
  openai: "gpt-4.1-mini",
  fake: "fake-1",
}

const env = (name: string) => (process.env[name] || "").trim()

export function translateConfig(): TranslateConfig | null {
  const provider = env("TRANSLATE_PROVIDER").toLowerCase()
  if (provider === "fake") return { provider: "fake", apiKey: "", model: env("TRANSLATE_MODEL") || DEFAULT_MODELS.fake }
  if (provider !== "anthropic" && provider !== "openai") return null
  const apiKey = env(provider === "anthropic" ? "ANTHROPIC_API_KEY" : "OPENAI_API_KEY")
  if (!apiKey) return null
  return { provider, apiKey, model: env("TRANSLATE_MODEL") || DEFAULT_MODELS[provider] }
}

export const translateEnabled = () => translateConfig() !== null

/** Why the feature is off, in words (names only, never values). Null when it is on. */
export function translateOffReason(): string | null {
  if (translateConfig()) return null
  const provider = env("TRANSLATE_PROVIDER").toLowerCase()
  if (!provider) return "TRANSLATE_PROVIDER is not set"
  if (provider === "anthropic" || provider === "openai") {
    return `TRANSLATE_PROVIDER=${provider} but ${provider === "anthropic" ? "ANTHROPIC_API_KEY" : "OPENAI_API_KEY"} is empty`
  }
  return "TRANSLATE_PROVIDER must be anthropic, openai or fake"
}

let announced = false
/** One line at start-up (and only once per process) saying whether auto-translation is on. */
export function announceTranslate(log: (m: string) => void = console.log) {
  if (announced) return
  announced = true
  const cfg = translateConfig()
  if (cfg) log(`[translate] auto-translation is ON (provider ${cfg.provider}, model ${cfg.model})`)
  else log(`[translate] auto-translation is OFF (${translateOffReason()})`)
}
