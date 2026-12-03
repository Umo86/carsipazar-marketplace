import type { ExecArgs } from "@medusajs/framework/types"
import { findPending, translateOne } from "../lib/translate/apply"
import { translateConfig, translateOffReason } from "../lib/translate/config"

// Translates every product and shop that needs it (new text, changed text, never translated).
//   DRY_RUN=1 bunx medusa exec ./src/scripts/translate-backfill.ts     lists what would be translated; no AI calls
//   LIMIT=20  bunx medusa exec ./src/scripts/translate-backfill.ts     translates at most 20 (products first, then shops)
// Sample products and shops with human-checked Turkish text are never touched. Prints counts only, never a key.
export default async function translateBackfill({ container }: ExecArgs) {
  const dry = ["1", "true", "yes"].includes(String(process.env.DRY_RUN || "").toLowerCase())
  const limit = Number(process.env.LIMIT) > 0 ? Number(process.env.LIMIT) : Infinity
  const cfg = translateConfig()
  if (!cfg && !dry) {
    console.log(`Auto-translation is OFF (${translateOffReason()}). Nothing was changed. Use DRY_RUN=1 to see what would be translated.`)
    return
  }
  console.log(cfg ? `Provider: ${cfg.provider}, model: ${cfg.model}` : `Provider: none (dry run only; ${translateOffReason()})`)
  console.log(dry ? "DRY RUN: no AI calls, nothing is saved" : `LIMIT: ${Number.isFinite(limit) ? limit : "none"}`)

  let left = limit
  const totals = { translated: 0, kept: 0, failed: 0, skipped: 0, flags: 0 }
  for (const kind of ["product", "seller"] as const) {
    const found = await findPending(container, kind, { limit: left })
    const toTranslate = found.pending.filter((p) => p.action === "translate")
    const toFlag = found.pending.filter((p) => p.action === "flags")
    console.log(
      `${kind === "product" ? "Products" : "Shops"}: ${found.scanned} checked, ${found.human} human text (never touched), ${found.current} up to date, ${found.empty} with nothing to translate, ` +
        `${toTranslate.length} to translate${toFlag.length ? `, ${toFlag.length} hand-edit flags to record` : ""}`
    )
    if (dry) {
      for (const p of toTranslate) console.log(`  would translate ${kind} ${p.id}`)
      continue
    }
    for (const p of found.pending) {
      const r = await translateOne(container, p.kind, p.id, { ignoreBackoff: true })
      if (p.action === "flags") totals.flags++
      else if (r.status === "translated") totals.translated++
      else if (r.status === "kept") totals.kept++
      else if (r.status === "failed") totals.failed++
      else totals.skipped++
      if (p.action === "translate") left--
    }
    if (left <= 0) break
  }
  if (!dry) console.log(`Done: ${totals.translated} translated, ${totals.kept} kept as they were (hand-edited text), ${totals.failed} failed (the job retries them), ${totals.skipped} skipped, ${totals.flags} flags recorded.`)
}
