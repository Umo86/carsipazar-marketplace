export type Lang = "en" | "tr"

export const langOf = (...candidates: unknown[]): Lang => {
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) {
      const v = c.trim().toLowerCase()
      if (v === "tr" || v.startsWith("tr-") || v.startsWith("tr_")) return "tr"
      if (v === "en" || v.startsWith("en-") || v.startsWith("en_")) return "en"
    }
  }
  return "en"
}

export const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

const num = (v: any): number => {
  if (v === null || v === undefined) return 0
  if (typeof v === "number") return v
  if (typeof v === "string") return Number(v) || 0
  if (typeof v === "object" && "value" in v) return Number(v.value) || 0
  if (typeof v?.toNumber === "function") return v.toNumber()
  return Number(v) || 0
}
export const toNumber = num

/** Medusa v2 stores major units (12.5 = £12.50). Always two decimals, GBP as "£", same in both languages. */
export const money = (amount: unknown, currency = "gbp", _lang: Lang = "en") => {
  const n = num(amount)
  const code = (currency || "gbp").toUpperCase()
  const fixed = Math.abs(n).toFixed(2)
  const [int, dec] = fixed.split(".")
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
  const body = `${grouped}.${dec}`
  const sym = code === "GBP" ? "£" : code === "EUR" ? "€" : code === "TRY" ? "₺" : `${code} `
  return `${n < 0 ? "-" : ""}${sym}${body}`
}

export const orderNo = (displayId: unknown) => (displayId === null || displayId === undefined || displayId === "" ? "" : `#${displayId}`)
