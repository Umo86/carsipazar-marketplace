import type { MedusaContainer } from "@medusajs/framework/types"
import { findPending, translateOne } from "../lib/translate/apply"
import { translateEnabled } from "../lib/translate/config"

const BATCH = Number(process.env.TRANSLATE_JOB_BATCH) > 0 ? Number(process.env.TRANSLATE_JOB_BATCH) : 20
const SCAN_MAX = 3000

// Every 15 minutes: picks up products and shops whose text changed but whose translation is missing or stale
// (the first try failed, the API was restarted mid-way, ...). At most BATCH translations per run (default 20) so cost stays small.
// Hand-edit flags are fixed for free and do not count against the batch. Off -> returns at once.
export default async function autoTranslateJob(container: MedusaContainer) {
  if (!translateEnabled()) return
  let left = BATCH
  for (const kind of ["product", "seller"] as const) {
    const found = await findPending(container, kind, { limit: left, scanMax: SCAN_MAX, skipBackoff: true })
    for (const p of found.pending) {
      if (p.action === "translate" && left <= 0) break
      const r = await translateOne(container, p.kind, p.id)
      if (p.action === "translate" && (r.status === "translated" || r.status === "kept" || r.status === "failed")) left--
    }
  }
}

export const config = {
  name: "carsipazar-auto-translate",
  schedule: "*/15 * * * *",
}
