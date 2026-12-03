import type { TranslateConfig } from "./config"

export const TIMEOUT_MS = 20_000

/** Never let a key travel in an error message: strip anything that looks like one, and the configured key itself. */
export function scrub(message: string, apiKey?: string): string {
  let m = String(message || "")
  if (apiKey) m = m.split(apiKey).join("[key]")
  return m.replace(/\bsk-[A-Za-z0-9_*.-]+/g, "[key]").slice(0, 300)
}

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: ctrl.signal })
    const text = await res.text()
    if (!res.ok) {
      // 401/403 bodies can echo part of the key: say only that the key was refused
      const detail = res.status === 401 || res.status === 403 ? "the provider refused the API key" : scrub(text.slice(0, 200)) // translateText() scrubs again with the configured key
      const err: any = new Error(`HTTP ${res.status}: ${detail}`)
      err.status = res.status
      throw err
    }
    try {
      return JSON.parse(text)
    } catch {
      const err: any = new Error("the provider sent an answer that is not JSON")
      err.status = res.status
      throw err
    }
  } finally {
    clearTimeout(timer)
  }
}

// Timeouts, network errors and server-side errors (5xx, Anthropic's 529 "overloaded") get one more try after 2 s.
// A 429 (rate limit / no credit) is not retried here: the per-item pause in apply.ts and the 15-minute job handle it.
const retryable = (e: any) => e?.name === "AbortError" || (typeof e?.status === "number" ? e.status >= 500 : true)

/** One request with a 20 s timeout and at most one retry. */
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (e: any) {
    if (!retryable(e)) throw e
    await new Promise((r) => setTimeout(r, 2000))
    return await fn()
  }
}

// Enough for a 5,000-character description in either language, with its HTML and JSON escaping.
const MAX_OUTPUT_TOKENS = 8192

/** Sends system + user text to the provider and returns the raw text of the answer. */
export async function callModel(cfg: TranslateConfig, system: string, user: string): Promise<string> {
  if (cfg.provider === "anthropic") {
    const data = await withRetry(() =>
      postJson(
        "https://api.anthropic.com/v1/messages",
        { "x-api-key": cfg.apiKey, "anthropic-version": "2023-06-01" },
        { model: cfg.model, max_tokens: MAX_OUTPUT_TOKENS, system, messages: [{ role: "user", content: user }] }
      )
    )
    if (data?.stop_reason === "max_tokens") throw new Error("the answer was cut off (too long)")
    if (data?.stop_reason === "refusal") throw new Error("the model declined to translate this text")
    const text = (Array.isArray(data?.content) ? data.content : []).filter((b: any) => b?.type === "text").map((b: any) => String(b.text ?? "")).join("")
    return text
  }
  if (cfg.provider === "openai") {
    const data = await withRetry(() =>
      postJson(
        "https://api.openai.com/v1/chat/completions",
        { authorization: `Bearer ${cfg.apiKey}` },
        {
          model: cfg.model,
          max_completion_tokens: MAX_OUTPUT_TOKENS,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }
      )
    )
    const choice = data?.choices?.[0]
    if (choice?.finish_reason === "length") throw new Error("the answer was cut off (too long)")
    if (choice?.message?.refusal) throw new Error("the model declined to translate this text")
    return String(choice?.message?.content ?? "")
  }
  throw new Error("no real provider configured")
}
