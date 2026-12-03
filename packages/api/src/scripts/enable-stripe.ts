import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Turns card payments on for the United Kingdom region. Safe to run more than once.
 *
 *   bunx medusa exec ./src/scripts/enable-stripe.ts                       # add Stripe, keep manual payment
 *   REMOVE_MANUAL=true bunx medusa exec ./src/scripts/enable-stripe.ts    # add Stripe, remove manual payment
 *   DISABLE_STRIPE=true bunx medusa exec ./src/scripts/enable-stripe.ts   # back to manual payment only
 *   FORCE=true ...                                                        # skip the open-manual-payments check
 *
 * Run it BEFORE the API is started with the Stripe settings (it works while the API service is stopped: it only
 * needs the database and the settings in packages/api/.env). Order: add settings -> db:migrate -> this script with
 * REMOVE_MANUAL=true -> start/restart the API. The Stripe connector's capture job acts on EVERY authorised payment
 * collection, including manual-payment ones, so the manual method must be gone before it first runs.
 *
 * Safety checks:
 *  - REMOVE_MANUAL=true first makes one harmless authenticated Stripe call (balance); if Stripe rejects the key
 *    (or cannot be reached) nothing is changed, so a mistyped key can never leave the shop with no payment method.
 *  - Open authorised manual-payment collections (orders paid by "manual payment" that are not captured or cancelled)
 *    are listed and the script refuses, unless FORCE=true.
 *
 * The Stripe provider only exists when STRIPE_SECRET_KEY, STRIPE_OPERATOR_WEBHOOK_SECRET and
 * STRIPE_SELLERS_WEBHOOK_SECRET are set in packages/api/.env (see deploy/STRIPE-SETUP.md).
 */
const STRIPE = "pp_stripe-connector_stripe"
const MANUAL = "pp_system_default"

/** One harmless authenticated call. Returns null when the key works, otherwise a short reason (never the key). */
async function checkStripeKey(): Promise<string | null> {
  const key = (process.env.STRIPE_SECRET_KEY || "").trim()
  if (!key) return "STRIPE_SECRET_KEY is not set"
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    // "stripe" is a dependency of the connector plugin, so it is looked up from the plugin's own folder.
    const Stripe = require(require.resolve("stripe", { paths: [require.resolve("@mercurjs/stripe-connector-plugin/package.json")] }))
    // STRIPE_API_BASE_URL is only for local tests against a fake Stripe (for example http://127.0.0.1:12111).
    const base = (process.env.STRIPE_API_BASE_URL || "").trim()
    const extra: Record<string, unknown> = {}
    if (base) {
      const u = new URL(base)
      extra.host = u.hostname
      extra.port = u.port
      extra.protocol = u.protocol.replace(":", "")
    }
    const stripe = new Stripe(key, { maxNetworkRetries: 0, timeout: 15000, ...extra })
    await stripe.balance.retrieve()
    return null
  } catch (e: any) {
    const type = String(e?.type || e?.name || "error")
    if (/authentication/i.test(type) || e?.statusCode === 401) return "Stripe rejected the key (authentication failed)"
    if (/permission/i.test(type) || e?.statusCode === 403) return "Stripe says this key has no permission to read the balance"
    if (/connection/i.test(type)) return "Stripe could not be reached from this machine, so the key could not be checked"
    return `the Stripe check failed (${type})`
  }
}

/** Authorised payment collections whose payment is "manual payment" and not yet captured or cancelled. */
async function openManualCollections(container: ExecArgs["container"]) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "payment_collection",
    fields: ["id", "amount", "currency_code", "created_at", "payments.provider_id", "payments.captured_at", "payments.canceled_at"],
    filters: { status: "authorized" },
  })
  return (data as any[])
    .filter((c) => (c.payments ?? []).some((p: any) => p.provider_id === MANUAL && !p.captured_at && !p.canceled_at))
    .map((c) => ({ id: c.id, amount: Number(c.amount?.value ?? c.amount ?? 0).toFixed(2), currency: String(c.currency_code || "").toUpperCase(), since: new Date(c.created_at).toISOString().slice(0, 10) }))
}

export default async function enableStripe({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const removeManual = process.env.REMOVE_MANUAL === "true"
  const disable = process.env.DISABLE_STRIPE === "true"

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "countries.iso_2", "payment_providers.id"],
  })
  const region =
    (regions as any[]).find((r) => (r.countries ?? []).some((c: any) => c.iso_2 === "gb")) ??
    (regions as any[]).find((r) => /united kingdom/i.test(r.name))
  if (!region) {
    console.log("ENABLE-STRIPE: no United Kingdom region found; nothing changed")
    process.exitCode = 1
    return
  }

  const payment = container.resolve(Modules.PAYMENT)
  const known = await payment.listPaymentProviders({ id: [STRIPE, MANUAL] })
  const stripeKnown = known.some((p: any) => p.id === STRIPE && p.is_enabled)
  const before: string[] = (region.payment_providers ?? []).map((p: any) => p.id)

  let wanted = new Set(before)
  if (disable) {
    wanted.delete(STRIPE)
    wanted.add(MANUAL)
  } else {
    if (!stripeKnown) {
      console.log(
        `ENABLE-STRIPE: the provider ${STRIPE} is not available. Add STRIPE_SECRET_KEY, STRIPE_OPERATOR_WEBHOOK_SECRET and ` +
          "STRIPE_SELLERS_WEBHOOK_SECRET to packages/api/.env, run `bunx medusa db:migrate`, restart the API, then run this again. Nothing changed."
      )
      console.log(`ENABLE-STRIPE: ${region.name} offers: ${before.join(", ") || "(none)"}`)
      process.exitCode = 1
      return
    }
    if (removeManual) {
      const problem = await checkStripeKey()
      if (problem) {
        console.log(`ENABLE-STRIPE: REFUSED: ${problem}. Nothing changed; the region keeps: ${before.join(", ") || "(none)"}. Correct the Stripe settings in packages/api/.env and run this again.`)
        process.exitCode = 1
        return
      }
      console.log("ENABLE-STRIPE: the Stripe key was accepted (balance check)")
      const open = await openManualCollections(container)
      if (open.length && process.env.FORCE !== "true") {
        console.log(
          `ENABLE-STRIPE: REFUSED: ${open.length} order payment(s) were made with "manual payment" and are authorised but not captured or cancelled:\n` +
            open.map((o) => `  - payment collection ${o.id}, ${o.amount} ${o.currency}, since ${o.since}`).join("\n") +
            "\nThe Stripe connector's capture job handles every authorised payment and would mark these as captured without any money moving. " +
            "Settle them first (capture or cancel the orders in the admin panel), or run again with FORCE=true if you accept that. Nothing changed."
        )
        process.exitCode = 1
        return
      }
      if (open.length) console.log(`ENABLE-STRIPE: FORCE=true: continuing with ${open.length} open manual payment(s)`)
    }
    wanted.add(STRIPE)
    if (removeManual) wanted.delete(MANUAL)
  }

  const after = [...wanted].sort()
  const same = after.length === before.length && after.every((id) => before.includes(id))
  if (same) {
    console.log(`ENABLE-STRIPE: already set, nothing changed`)
  } else {
    await updateRegionsWorkflow(container).run({
      input: { selector: { id: region.id }, update: { payment_providers: after } },
    })
    console.log(`ENABLE-STRIPE: updated ${region.name}`)
  }
  const { data: check } = await query.graph({ entity: "region", fields: ["name", "payment_providers.id"], filters: { id: region.id } })
  console.log(`ENABLE-STRIPE: ${check[0].name} now offers: ${(check[0].payment_providers ?? []).map((p: any) => p.id).sort().join(", ")}`)
}
