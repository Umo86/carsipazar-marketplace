import { esc } from "./email/format"
import type { EmailContent } from "./email/templates"

/**
 * Orders the shopper has paid for (money is on the platform's Stripe account) that a shop still has not
 * dispatched after N days. The shop is NOT paid for them (a shop is only paid once its order is fulfilled);
 * this only tells the operator so they can chase the shop or refund the shopper.
 */

export const DEFAULT_UNFULFILLED_ALERT_DAYS = 14

/** STRIPE_UNFULFILLED_ALERT_DAYS: a positive whole number of days; anything else falls back to 14. */
export function unfulfilledAlertDays(raw: string | undefined | null = process.env.STRIPE_UNFULFILLED_ALERT_DAYS): number {
  const n = Number(String(raw ?? "").trim())
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_UNFULFILLED_ALERT_DAYS
}

export type CandidateOrder = {
  id: string
  display_id?: number | string | null
  status?: string | null
  canceled_at?: string | Date | null
  created_at: string | Date
  total?: unknown
  currency_code?: string | null
  fulfillment_status?: string | null
  seller?: { id?: string; name?: string } | null
  payment_collections?: Array<{
    payments?: Array<{ provider_id?: string | null; captured_at?: string | Date | null; canceled_at?: string | Date | null; captures?: unknown[] | null }> | null
  }> | null
}

export type StaleOrder = {
  order_id: string
  display_id: string
  seller_id: string
  seller_name: string
  days_waiting: number
  total: string
  currency: string
  placed_at: string
}

const STRIPE_PROVIDER = "pp_stripe-connector_stripe"
const FULFILLED = ["fulfilled", "partially_shipped", "shipped", "partially_delivered", "delivered"]

/** True when the order has a captured, not cancelled, Stripe payment of its own. */
const paidThroughStripe = (order: CandidateOrder) =>
  (order.payment_collections ?? []).some((c) =>
    (c.payments ?? []).some((p) => p.provider_id === STRIPE_PROVIDER && !p.canceled_at && (!!p.captured_at || (p.captures ?? []).length > 0))
  )

/**
 * The paid Stripe orders placed more than `days` days ago that are neither fulfilled nor cancelled.
 * `fulfillment_status` is the derived status ("not_fulfilled", "partially_fulfilled", "fulfilled", ...).
 */
export function findStaleOrders(orders: CandidateOrder[], now: Date, days: number): StaleOrder[] {
  const cutoff = now.getTime() - days * 24 * 3600 * 1000
  return orders
    .filter((o) => {
      if (o.canceled_at || o.status === "canceled" || o.status === "archived") return false
      if (FULFILLED.includes(String(o.fulfillment_status ?? "not_fulfilled"))) return false
      if (new Date(o.created_at).getTime() > cutoff) return false
      return paidThroughStripe(o)
    })
    .map((o) => ({
      order_id: o.id,
      display_id: o.display_id === null || o.display_id === undefined ? o.id : `#${o.display_id}`,
      seller_id: o.seller?.id ?? "",
      seller_name: o.seller?.name ?? "(unknown shop)",
      days_waiting: Math.floor((now.getTime() - new Date(o.created_at).getTime()) / (24 * 3600 * 1000)),
      total: Number(typeof o.total === "object" && o.total !== null ? (o.total as any).value ?? (o.total as any).numeric ?? 0 : o.total ?? 0).toFixed(2),
      currency: String(o.currency_code ?? "").toUpperCase(),
      placed_at: new Date(o.created_at).toISOString().slice(0, 10),
    }))
    .sort((a, b) => b.days_waiting - a.days_waiting)
}

export function buildUnfulfilledEmail(rows: StaleOrder[], days: number, adminUrl: string): EmailContent {
  const subject = `[CarsiPazar] ${rows.length} paid order(s) not dispatched after ${days} days`
  const lines = rows.map((r) => `- ${r.display_id}  ${r.seller_name}  ${r.total} ${r.currency}  placed ${r.placed_at}  (${r.days_waiting} days)`)
  const text = [
    `These orders have been paid by the shopper but the shop has not dispatched them for more than ${days} days.`,
    `The shop is NOT paid for them: its money is only sent after the order is fulfilled. Please chase the shop, or cancel the order in the admin (that refunds the shopper).`,
    "",
    ...lines,
    "",
    `Admin: ${adminUrl}`,
  ].join("\n")
  const html = `<p>These orders have been paid by the shopper but the shop has not dispatched them for more than ${esc(days)} days.</p>
<p>The shop is <strong>not</strong> paid for them: its money is only sent after the order is fulfilled. Please chase the shop, or cancel the order in the admin (that refunds the shopper).</p>
<ul>${rows
    .map((r) => `<li>${esc(r.display_id)} &middot; ${esc(r.seller_name)} &middot; ${esc(r.total)} ${esc(r.currency)} &middot; placed ${esc(r.placed_at)} (${esc(r.days_waiting)} days)</li>`)
    .join("")}</ul>
<p><a href="${esc(adminUrl)}">Open the admin</a></p>`
  return { subject, text, html }
}

// ---------------------------------------------------------------------------------------------------------------
// Charged but no order.
//
// With the card charged at checkout, the money is taken BEFORE the order is written. If creating the order then
// fails (for example the last item sold out a second earlier), Medusa refunds the charge only when it already has a
// payment record for it, which normally happens via the payment_intent.succeeded webhook. If that also fails, the
// shopper has paid and there is no order. This lists such charges so a person can refund them. It never refunds.
// ---------------------------------------------------------------------------------------------------------------

export type CapturedCartPayment = {
  id: string
  amount?: unknown
  currency_code?: string | null
  captured_at?: string | Date | null
  payment_collection_id?: string | null
  data?: { id?: string } | null
  refunds?: Array<{ amount?: unknown; raw_amount?: unknown }> | null
}

export type OrphanCharge = { payment_id: string; payment_intent: string; amount: string; currency: string; charged_at: string; cart_id: string }

const asNumber = (v: unknown): number =>
  Number(typeof v === "object" && v !== null ? (v as any).value ?? (v as any).numeric ?? 0 : v ?? 0) || 0

/**
 * Captured cart payments (a payment collection linked to a cart) whose cart has no order and that are not fully
 * refunded. `cartByCollection`: payment_collection_id -> cart_id. `cartsWithOrder`: cart ids that have an order.
 */
export function findChargesWithoutOrder(
  payments: CapturedCartPayment[],
  cartByCollection: Map<string, string>,
  cartsWithOrder: Set<string>
): OrphanCharge[] {
  const out: OrphanCharge[] = []
  for (const p of payments) {
    if (!p.captured_at || !p.payment_collection_id) continue
    const cartId = cartByCollection.get(p.payment_collection_id)
    if (!cartId || cartsWithOrder.has(cartId)) continue
    const refunded = (p.refunds ?? []).reduce((a, r) => a + asNumber(r.raw_amount ?? r.amount), 0)
    const left = asNumber(p.amount) - refunded
    if (left <= 0.004) continue
    out.push({
      payment_id: p.id,
      payment_intent: String(p.data?.id ?? ""),
      amount: left.toFixed(2),
      currency: String(p.currency_code ?? "").toUpperCase(),
      charged_at: new Date(p.captured_at).toISOString().slice(0, 16).replace("T", " ") + " UTC",
      cart_id: cartId,
    })
  }
  return out
}

export function buildChargesWithoutOrderEmail(rows: OrphanCharge[]): EmailContent {
  const subject = `[CarsiPazar] ACTION: ${rows.length} card payment(s) taken with no order`
  const intro =
    "The shopper's card was charged but no order was created. Please check each payment in Stripe (Payments, search the pi_ id) and refund it there if the shopper has no order."
  const lines = rows.map((r) => `- ${r.payment_intent || r.payment_id}  ${r.amount} ${r.currency}  charged ${r.charged_at}  (cart ${r.cart_id})`)
  const text = [intro, "", ...lines].join("\n")
  const html = `<p>${esc(intro)}</p><ul>${rows
    .map((r) => `<li>${esc(r.payment_intent || r.payment_id)} &middot; ${esc(r.amount)} ${esc(r.currency)} &middot; charged ${esc(r.charged_at)} &middot; cart ${esc(r.cart_id)}</li>`)
    .join("")}</ul>`
  return { subject, text, html }
}
