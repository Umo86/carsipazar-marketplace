import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Turns card payments on for the United Kingdom region. Safe to run more than once.
 *
 *   bunx medusa exec ./src/scripts/enable-stripe.ts                       # add Stripe, keep manual payment
 *   REMOVE_MANUAL=true bunx medusa exec ./src/scripts/enable-stripe.ts    # add Stripe, remove manual payment
 *   DISABLE_STRIPE=true bunx medusa exec ./src/scripts/enable-stripe.ts   # back to manual payment only
 *
 * The Stripe provider only exists when STRIPE_SECRET_KEY, STRIPE_OPERATOR_WEBHOOK_SECRET and
 * STRIPE_SELLERS_WEBHOOK_SECRET are set in packages/api/.env (see deploy/STRIPE-SETUP.md).
 */
const STRIPE = "pp_stripe-connector_stripe"
const MANUAL = "pp_system_default"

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
