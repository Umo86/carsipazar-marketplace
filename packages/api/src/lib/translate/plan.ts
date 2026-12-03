import { hashText, MAX_DESCRIPTION, plain, str } from "./text"

// What auto-translation stores, in metadata (never dropping other keys):
//   source English  -> title_tr, description_tr          source Turkish -> title_en, description_en
//   translation     -> { source, auto:true, model, at, source_hash, title_out_hash, desc_out_hash, edited, title_edited, description_edited }
// A product or shop that has translated text but NO `translation` record is human text and is never touched.

export type Kind = "product" | "seller"
export type Field = "title" | "description"
export type Source = "en" | "tr"

export type Entity = { title?: unknown; description?: unknown; metadata?: Record<string, unknown> | null }

export type TranslationRecord = {
  source: Source
  auto: true
  model: string
  at: string
  source_hash: string
  title_out_hash?: string
  desc_out_hash?: string
  edited?: boolean
  title_edited?: boolean
  description_edited?: boolean
  desc_skipped?: "too_long"
}

export const fieldsOf = (kind: Kind): Field[] => (kind === "product" ? ["title", "description"] : ["description"])
/** Metadata key that holds the translated text of a field, for a given source language. */
export const outKey = (field: Field, source: Source) => `${field}_${source === "en" ? "tr" : "en"}`
export const outHashKey = (field: Field) => (field === "title" ? "title_out_hash" : "desc_out_hash")
export const editedKey = (field: Field) => (field === "title" ? "title_edited" : "description_edited")

/** The text the shop wrote: trimmed; a description with no real text counts as empty. */
export function sourceText(e: Entity, kind: Kind): { title: string; description: string } {
  const title = kind === "product" ? str(e.title).trim() : ""
  let description = str(e.description).trim()
  if (!plain(description)) description = ""
  return { title, description }
}

export const sourceHash = (t: { title: string; description: string }) => hashText(`${t.title}\u0000${t.description}`)

export const record = (meta: Record<string, unknown> | null | undefined): TranslationRecord | null => {
  const r = meta?.translation
  return r && typeof r === "object" && !Array.isArray(r) ? (r as TranslationRecord) : null
}

const HUMAN_KEYS = ["title_tr", "description_tr", "title_en", "description_en"]
const hasHumanText = (meta: Record<string, unknown>) => HUMAN_KEYS.some((k) => str(meta[k]).trim() !== "")

/**
 * Which translated fields the shop has changed by hand since the AI wrote them. Sticky while the corrected text is there
 * (later changes of the shop's own text do not overwrite it); deleting the corrected text clears the flag, so the field is
 * translated automatically again.
 */
export function editedFlags(meta: Record<string, unknown>, rec: TranslationRecord, kind: Kind): Record<Field, boolean> {
  const out = { title: false, description: false } as Record<Field, boolean>
  for (const f of fieldsOf(kind)) {
    const stored = str(meta[outKey(f, rec.source)])
    const was = rec[outHashKey(f)]
    out[f] = stored.trim() !== "" && (rec[editedKey(f)] === true || (!!was && hashText(stored) !== was))
  }
  return out
}

/**
 * Fields with source text whose translation is missing although nothing explains it (not corrected by hand, not too long):
 * the shop deleted a corrected translation, or an earlier run had nothing to translate there. Never true for a field the
 * AI cannot fill (too long), so a translate run always ends with no missing field, and cannot repeat itself.
 */
export function missingFields(meta: Record<string, unknown>, rec: TranslationRecord, kind: Kind, src: { title: string; description: string }): Field[] {
  return fieldsOf(kind).filter(
    (f) => src[f] !== "" && !(f === "description" && descriptionTooLong(src)) && str(meta[outKey(f, rec.source)]).trim() === ""
  )
}

export type Plan =
  | { action: "none"; reason: "human" | "empty" | "current" | "flags-current" }
  | { action: "flags"; src: ReturnType<typeof sourceText>; hash: string; flags: Record<Field, boolean> }
  | { action: "translate"; src: ReturnType<typeof sourceText>; hash: string; flags: Record<Field, boolean>; rec: TranslationRecord | null }

/** Decides, with no network and no writes, what an entity needs. */
export function planTranslation(e: Entity, kind: Kind): Plan {
  const meta = (e.metadata ?? {}) as Record<string, unknown>
  const rec = record(meta)
  if (!rec && hasHumanText(meta)) return { action: "none", reason: "human" }
  if (rec && rec.auto !== true) return { action: "none", reason: "human" }
  const src = sourceText(e, kind)
  if (kind === "product" ? !src.title : !src.description) return { action: "none", reason: "empty" }
  const hash = sourceHash(src)
  if (!rec) return { action: "translate", src, hash, flags: { title: false, description: false }, rec: null }
  const flags = editedFlags(meta, rec, kind)
  if (rec.source_hash !== hash) return { action: "translate", src, hash, flags, rec }
  if (missingFields(meta, rec, kind, src).length) return { action: "translate", src, hash, flags, rec }
  const stored = fieldsOf(kind).every((f) => (rec[editedKey(f)] === true) === flags[f]) && (rec.edited === true) === (flags.title || flags.description)
  return stored ? { action: "none", reason: "current" } : { action: "flags", src, hash, flags }
}

export const descriptionTooLong = (src: { description: string }) => src.description.length > MAX_DESCRIPTION
