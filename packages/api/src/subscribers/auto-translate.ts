import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { translateOne } from "../lib/translate/apply"
import { translateEnabled } from "../lib/translate/config"

type Payload = { id?: string }

// Runs in the background after the shop's save has already finished, so the AI call can never slow down or break it.
// product.created / product.updated -> the product's title and description; seller.created / seller.updated -> the shop description.
// Writing the translation back never loops: it stores the hash of the text it translated, and an unchanged hash ends the run.
// Off (no TRANSLATE_PROVIDER / key) -> returns at once.
export default async function autoTranslateHandler({ event, container }: SubscriberArgs<Payload | Payload[]>) {
  if (!translateEnabled()) return
  const kind = event.name.startsWith("seller.") ? "seller" : "product"
  const payloads = Array.isArray(event.data) ? event.data : [event.data]
  for (const p of payloads) {
    if (!p?.id) continue
    try {
      await translateOne(container, kind, p.id)
    } catch (e: any) {
      // translateOne catches its own errors; this is the last line of defence and never prints a key
      console.error(`[translate] ${kind} ${p.id}: ${String(e?.message || e).slice(0, 200)}`)
    }
  }
}

export const config: SubscriberConfig = {
  event: ["product.created", "product.updated", "seller.created", "seller.updated"],
  context: { subscriberId: "carsipazar-auto-translate" },
}
