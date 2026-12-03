import crypto from "crypto"

export const MAX_TITLE = 300
export const MAX_DESCRIPTION = 5000

/** Short, stable fingerprint of a piece of text. Empty / missing text has the fingerprint of "". */
export const hashText = (s: unknown): string =>
  crypto.createHash("sha256").update(typeof s === "string" ? s.trim() : "").digest("hex").slice(0, 16)

export const str = (v: unknown): string => (typeof v === "string" ? v : "")

/** Text with tags and spaces removed: "" means there is nothing to translate. */
export const plain = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim()

const TR_CHARS = /[çğışöüÇĞİŞÖÜ]/
const TR_WORDS = /\b(ve|ile|için|bir|bu|çok|değil|gibi|olarak|daha|kadar|ürün|renk|boy|kumaş|siyah|beyaz|kırmızı|mavi|yeşil)\b/i

/** Cheap guess used by the fake provider only (the real providers detect the language themselves). */
export const looksTurkish = (s: string): boolean => TR_CHARS.test(s) || TR_WORDS.test(s)
