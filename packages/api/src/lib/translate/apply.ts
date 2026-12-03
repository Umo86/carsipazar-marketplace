import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { translateConfig } from "./config"
import {
  descriptionTooLong,
  editedKey,
  fieldsOf,
  outHashKey,
  outKey,
  planTranslation,
  record,
  sourceHash,
  sourceText,
  type Entity,
  type Field,
  type Kind,
  type Source,
  type TranslationRecord,
} from "./plan"
import { revalidateTags } from "./revalidate"
import { hashText, str } from "./text"
import { translateText } from "./translate"

type Container = { resolve: (key: string) => any }

export type Result =
  | { status: "off" | "busy" | "backoff" | "not-found" | "human" | "empty" | "current" | "changed" }
  | { status: "flags" | "translated" | "kept"; source?: Source; fields?: Field[]; edited?: Field[] }
  | { status: "failed"; error: string }

// ---------- one at a time per product/shop, and a pause after a failure (in memory; a restart clears both) ----------
const running = new Set<string>()
const failures = new Map<string, { count: number; until: number }>()
const BACKOFF_MS = [10 * 60_000, 30 * 60_000, 2 * 3600_000, 6 * 3600_000]

export const inBackoff = (kind: Kind, id: string) => (failures.get(`${kind}:${id}`)?.until ?? 0) > Date.now()
export const clearBackoff = () => failures.clear()
function noteFailure(key: string) {
  const count = (failures.get(key)?.count ?? 0) + 1
  failures.set(key, { count, until: Date.now() + BACKOFF_MS[Math.min(count, BACKOFF_MS.length) - 1] })
}

const logger = (c: Container) => {
  try {
    return c.resolve(ContainerRegistrationKeys.LOGGER)
  } catch {
    return console as any
  }
}

type Loaded = { entity: Entity & { id: string; handle?: string }; shopName: string; category: string }

async function load(container: Container, kind: Kind, id: string): Promise<Loaded | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  if (kind === "seller") {
    const { data } = await query.graph({ entity: "seller", fields: ["id", "name", "handle", "description", "metadata"], filters: { id } })
    const s = data?.[0] as any
    return s ? { entity: s, shopName: str(s.name), category: "" } : null
  }
  const { data } = await query.graph({ entity: "product", fields: ["id", "handle", "title", "description", "metadata"], filters: { id } })
  const p = data?.[0] as any
  if (!p) return null
  let shopName = ""
  let category = ""
  try {
    const extra = await query.graph({ entity: "product", fields: ["seller.name", "categories.name"], filters: { id } })
    const row = extra.data?.[0] as any
    const seller = Array.isArray(row?.seller) ? row.seller[0] : row?.seller
    shopName = str(seller?.name)
    category = str(row?.categories?.[0]?.name)
  } catch {
    /* context only */
  }
  return { entity: p, shopName, category }
}

// A product's metadata is MERGED by Medusa (a key you leave out stays; "" removes it), so for a product only the keys this
// run changed are sent: a metadata key the shop changes at the same moment is never written back with an old value.
// A shop's metadata is stored as given, so the full, fresh metadata is sent.
async function save(container: Container, kind: Kind, id: string, metadata: Record<string, unknown>, changed: string[], remove: string[] = []) {
  if (kind === "seller") {
    await container.resolve("seller").updateSellers({ id, metadata })
  } else {
    const patch: Record<string, unknown> = {}
    for (const k of changed) if (k in metadata) patch[k] = metadata[k]
    for (const k of remove) patch[k] = ""
    await container.resolve(Modules.PRODUCT).updateProducts(id, { metadata: patch })
  }
}

const tagsFor = (kind: Kind, handle?: string) =>
  kind === "seller" ? ["sellers", ...(handle ? [`seller-${handle}`] : [])] : ["products", ...(handle ? [`product-${handle}`] : [])]

/**
 * Translates one product or shop if it needs it. Safe to call any number of times:
 * - nothing happens when the feature is off, when the text has not changed since the last translation (hash),
 *   or when the translated text is human text (no `translation` record);
 * - a translated field the shop corrected by hand is left alone (and flagged edited);
 * - a failure writes nothing (so it cannot trigger another save) and is retried later by the job.
 */
export async function translateOne(container: Container, kind: Kind, id: string, opts: { ignoreBackoff?: boolean } = {}): Promise<Result> {
  const cfg = translateConfig()
  if (!cfg) return { status: "off" }
  const key = `${kind}:${id}`
  if (running.has(key)) return { status: "busy" }
  if (!opts.ignoreBackoff && inBackoff(kind, id)) return { status: "backoff" }
  running.add(key)
  const log = logger(container)
  try {
    const loaded = await load(container, kind, id)
    if (!loaded) return { status: "not-found" }
    const plan = planTranslation(loaded.entity, kind)
    if (plan.action === "none") return { status: plan.reason === "flags-current" ? "current" : plan.reason }
    const meta = { ...((loaded.entity.metadata ?? {}) as Record<string, unknown>) }
    const prev = record(meta)

    if (plan.action === "flags") {
      const next: TranslationRecord = { ...(prev as TranslationRecord), edited: plan.flags.title || plan.flags.description }
      for (const f of fieldsOf(kind)) next[editedKey(f)] = plan.flags[f]
      await save(container, kind, id, { ...meta, translation: next }, ["translation"])
      await revalidateTags(tagsFor(kind, loaded.entity.handle))
      return { status: "flags", edited: fieldsOf(kind).filter((f) => plan.flags[f]) }
    }

    // Which fields still need the AI: not corrected by hand, and (for descriptions) not too long.
    const wanted = fieldsOf(kind).filter((f) => plan.src[f] !== "" && !plan.flags[f])
    const tooLong = descriptionTooLong(plan.src)
    const send = wanted.filter((f) => !(f === "description" && tooLong))
    let ai: Awaited<ReturnType<typeof translateText>> | null = null
    if (send.length) {
      try {
        ai = await translateText({
          kind: kind === "seller" ? "shop" : "product",
          title: send.includes("title") ? plan.src.title : undefined,
          description: send.includes("description") ? plan.src.description : undefined,
          shopName: loaded.shopName,
          category: loaded.category,
        })
      } catch (e: any) {
        noteFailure(key)
        log.warn(`[translate] ${kind} ${id}: translation failed (${e?.message || e}); will retry later`)
        return { status: "failed", error: String(e?.message || e) }
      }
    }

    // Re-read right before writing: if the shop saved again while the AI was working, drop this result (the next event / job run redoes it).
    const fresh = await load(container, kind, id)
    if (!fresh) return { status: "not-found" }
    const freshMeta = { ...((fresh.entity.metadata ?? {}) as Record<string, unknown>) }
    if (sourceHash(sourceText(fresh.entity, kind)) !== plan.hash || JSON.stringify(record(freshMeta)) !== JSON.stringify(prev)) {
      return { status: "changed" }
    }

    const source: Source = ai?.source ?? prev?.source ?? "en"
    const next: Record<string, unknown> = { ...freshMeta }
    const rec: TranslationRecord = {
      source,
      auto: true,
      model: ai?.model ?? prev?.model ?? cfg.model,
      at: new Date().toISOString(),
      source_hash: plan.hash,
    }
    const wrote: Field[] = []
    const edited: Field[] = []
    const removed: string[] = []
    const changed: string[] = ["translation"]
    const drop = (k: string) => {
      delete next[k]
      removed.push(k)
    }

    // The language flipped (the shop rewrote an English product in Turkish, or the reverse): the old translation sits under
    // the key of the language the shop now writes in, and would hide the shop's new text on that site. Remove it, also when
    // it was corrected by hand (it translated the old text). Only keys covered by the old auto record are removed.
    if (prev && ai && prev.source !== source) {
      for (const f of fieldsOf(kind)) {
        const oldKey = outKey(f, prev.source)
        if (oldKey in next && (prev[outHashKey(f)] || prev[editedKey(f)])) drop(oldKey)
      }
    }

    for (const f of fieldsOf(kind)) {
      const k = outKey(f, source)
      if (plan.src[f] === "") {
        // nothing written by the shop in this field: drop AI text that belonged to the old text
        if (prev && prev[outHashKey(f)] && hashText(str(next[k])) === prev[outHashKey(f)]) drop(k)
        continue
      }
      if (plan.flags[f] && (!prev || prev.source === source)) {
        // corrected by hand: keep the shop's text, remember the AI hash it differs from
        rec[editedKey(f)] = true
        if (prev?.[outHashKey(f)]) rec[outHashKey(f)] = prev[outHashKey(f)]
        edited.push(f)
        continue
      }
      if (send.includes(f) && ai) {
        const text = f === "title" ? ai.title : ai.description
        next[k] = text
        changed.push(k)
        rec[outHashKey(f)] = hashText(text)
        rec[editedKey(f)] = false
        wrote.push(f)
      } else if (f === "description" && tooLong) {
        drop(k)
        rec.desc_skipped = "too_long"
      }
    }
    rec.edited = edited.length > 0
    next.translation = rec
    await save(container, kind, id, next, changed, removed)
    failures.delete(key)
    await revalidateTags(tagsFor(kind, fresh.entity.handle))
    log.info(`[translate] ${kind} ${id}: ${wrote.length ? "translated " + wrote.join("+") : "kept"} (source ${source}${edited.length ? ", kept hand-edited " + edited.join("+") : ""})`)
    return { status: wrote.length ? "translated" : "kept", source, fields: wrote, edited }
  } catch (e: any) {
    noteFailure(key)
    log.warn(`[translate] ${kind} ${id}: ${String(e?.message || e).slice(0, 200)}`)
    return { status: "failed", error: String(e?.message || e).slice(0, 200) }
  } finally {
    running.delete(key)
  }
}

export type Pending = { kind: Kind; id: string; action: "translate" | "flags" }

/**
 * Finds products or shops that need work (text changed, never translated, or a hand edit not yet flagged).
 * Most recently updated first. `scanMax` caps how many rows are looked at; `limit` caps how many are returned
 * (flag-only fixes are free, so they do not count against `limit`).
 */
export async function findPending(
  container: Container,
  kind: Kind,
  opts: { limit?: number; scanMax?: number; skipBackoff?: boolean } = {}
): Promise<{ pending: Pending[]; scanned: number; human: number; current: number; empty: number }> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const entity = kind === "seller" ? "seller" : "product"
  const limit = opts.limit ?? Infinity
  const scanMax = opts.scanMax ?? Infinity
  const out = { pending: [] as Pending[], scanned: 0, human: 0, current: 0, empty: 0 }
  let translateCount = 0
  const page = 100
  for (let skip = 0; skip < scanMax; skip += page) {
    const { data } = await query.graph({
      entity,
      fields: ["id", "title", "description", "metadata"].filter((f) => !(kind === "seller" && f === "title")),
      pagination: { take: Math.min(page, scanMax - skip), skip, order: { updated_at: "DESC" } },
    })
    const rows = (data ?? []) as any[]
    for (const row of rows) {
      out.scanned++
      const plan = planTranslation(row, kind)
      if (plan.action === "none") {
        if (plan.reason === "human") out.human++
        else if (plan.reason === "empty") out.empty++
        else out.current++
      } else if (plan.action === "flags") out.pending.push({ kind, id: row.id, action: "flags" })
      else if (translateCount < limit && !(opts.skipBackoff && inBackoff(kind, row.id))) {
        translateCount++
        out.pending.push({ kind, id: row.id, action: "translate" })
      }
    }
    if (rows.length < page) break
    if (translateCount >= limit) break
  }
  return out
}
