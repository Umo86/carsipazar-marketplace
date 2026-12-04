import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ORDER_FULFILLMENT_FIELDS, deriveFulfillmentStatus } from "@mercurjs/core/workflows/payout/utils/fulfillment-status"
import { urls } from "../lib/email/config"
import { sendEmail } from "../lib/email/send"
import {
  buildChargesWithoutOrderEmail,
  buildUnfulfilledEmail,
  findChargesWithoutOrder,
  findStaleOrders,
  unfulfilledAlertDays,
} from "../lib/stripe-unfulfilled"

/**
 * Every day: (1) card payments taken at checkout for which no order exists (to refund by hand), and
 * (2) paid orders that a shop has not dispatched for STRIPE_UNFULFILLED_ALERT_DAYS days (default 14).
 * It only warns the operator (a log line, plus an email to STRIPE_ALERT_EMAIL when that is set and email works).
 * It never moves money: a shop is paid only after it fulfils the order, and cancelling the order in the admin
 * refunds the shopper. Does nothing unless Stripe is switched on.
 */
export default async function stripeUnfulfilledAlertJob(container: MedusaContainer) {
  if (!(process.env.STRIPE_SECRET_KEY || "").trim()) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const days = unfulfilledAlertDays()
  const now = new Date()
  const cutoff = new Date(now.getTime() - days * 24 * 3600 * 1000)

  const candidates: any[] = []
  const take = 200
  for (let skip = 0; ; skip += take) {
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "status",
        "canceled_at",
        "created_at",
        "total",
        "currency_code",
        "seller.id",
        "seller.name",
        "payment_collections.payments.provider_id",
        "payment_collections.payments.captured_at",
        "payment_collections.payments.canceled_at",
        "payment_collections.payments.captures.id",
        ...ORDER_FULFILLMENT_FIELDS,
      ],
      filters: { created_at: { $lt: cutoff }, status: { $nin: ["canceled", "archived", "draft"] } } as any,
      pagination: { take, skip, order: { created_at: "ASC" } },
    })
    candidates.push(...(data as any[]))
    if (data.length < take) break
  }

  const rows = findStaleOrders(
    candidates.map((o) => ({ ...o, fulfillment_status: deriveFulfillmentStatus(o) })),
    now,
    days
  )
  const to = (process.env.STRIPE_ALERT_EMAIL || "").trim()
  const day = now.toISOString().slice(0, 10)

  // Card charged at checkout but no order was created (see lib/stripe-unfulfilled.ts). Last 30 days, older than 1 hour.
  try {
    const { data: payments } = await query.graph({
      entity: "payment",
      fields: ["id", "amount", "currency_code", "captured_at", "payment_collection_id", "data", "refunds.amount", "refunds.raw_amount"],
      filters: {
        provider_id: "pp_stripe-connector_stripe",
        captured_at: { $gte: new Date(now.getTime() - 30 * 24 * 3600 * 1000), $lt: new Date(now.getTime() - 3600 * 1000) },
      } as any,
    })
    const collectionIds = [...new Set((payments as any[]).map((p) => p.payment_collection_id).filter(Boolean))]
    const { data: links } = collectionIds.length
      ? await query.graph({ entity: "cart_payment_collection", fields: ["cart_id", "payment_collection_id"], filters: { payment_collection_id: collectionIds } })
      : { data: [] as any[] }
    const cartIds = [...new Set((links as any[]).map((l) => l.cart_id))]
    const { data: orderCarts } = cartIds.length
      ? await query.graph({ entity: "order_cart", fields: ["cart_id"], filters: { cart_id: cartIds } })
      : { data: [] as any[] }
    const orphans = findChargesWithoutOrder(
      payments as any[],
      new Map((links as any[]).map((l) => [l.payment_collection_id, l.cart_id])),
      new Set((orderCarts as any[]).map((l) => l.cart_id))
    )
    if (orphans.length) {
      logger.error(`[stripe] ${orphans.length} card payment(s) taken with NO order: ${orphans.map((o) => `${o.payment_intent || o.payment_id} ${o.amount} ${o.currency}`).join(", ")}`)
      if (to) {
        await sendEmail(container, {
          to,
          template: "stripe-charges-without-order",
          content: buildChargesWithoutOrderEmail(orphans),
          idempotencyKey: `stripe-charges-without-order:${day}`,
          data: { count: orphans.length },
        })
      }
    }
  } catch (e) {
    logger.warn(`[stripe] could not check for card payments without an order: ${(e as Error)?.message ?? e}`)
  }

  if (!rows.length) return

  logger.warn(
    `[stripe] ${rows.length} paid order(s) not dispatched after ${days} days: ` +
      rows.slice(0, 20).map((r) => `${r.display_id} (${r.seller_name}, ${r.days_waiting}d)`).join(", ") +
      (rows.length > 20 ? ", ..." : "")
  )
  if (!to) return
  await sendEmail(container, {
    to,
    template: "stripe-unfulfilled-orders",
    content: buildUnfulfilledEmail(rows, days, urls().admin),
    idempotencyKey: `stripe-unfulfilled-orders:${day}`,
    data: { count: rows.length, days },
  })
}

export const config = {
  name: "carsipazar-stripe-unfulfilled-alert",
  schedule: "17 7 * * *",
}
