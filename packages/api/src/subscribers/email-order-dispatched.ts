import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { urls } from "../lib/email/config"
import { cartMetadata, firstName, groupIdOfOrder, loadOrderGroup, loadOrders, shopperLang } from "../lib/email/data"
import { orderNo, toNumber } from "../lib/email/format"
import { safely, sendEmail } from "../lib/email/send"
import { dispatched } from "../lib/email/templates"

type Payload = { order_id?: string; fulfillment_id?: string; id?: string; no_notification?: boolean }

async function loadFulfillment(container: any, id: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "fulfillment",
    fields: ["id", "shipped_at", "requires_shipping", "canceled_at", "labels.tracking_number", "labels.tracking_url", "items.title", "items.quantity", "items.line_item_id", "order.id"],
    filters: { id },
  })
  return (data?.[0] ?? null) as any
}

/**
 * "Your order is on its way", sent once the parcel has really gone.
 * shipment.created          -> the dispatched email (with tracking when present), once per fulfilment.
 *                              If it already went out, an email "tracking added" is sent only for tracking
 *                              numbers that no earlier email for this fulfilment showed.
 * order.fulfillment_created -> a fulfilment is only "packed": nothing is sent, unless it needs no shipment
 *                              or was already marked shipped when it was created.
 */
export default async function orderDispatchedEmail({ event, container }: SubscriberArgs<Payload>) {
  await safely(container, "dispatched", async () => {
    if (event.data.no_notification) return
    const isShipment = event.name === "shipment.created"
    const fulfillmentId = isShipment ? event.data.id : event.data.fulfillment_id
    if (!fulfillmentId) return
    const f = await loadFulfillment(container, fulfillmentId)
    if (!f || f.canceled_at) return
    if (!isShipment && f.requires_shipping !== false && !f.shipped_at) return // packed only: wait for the shipment
    const orderId = event.data.order_id || f.order?.id
    if (!orderId) return
    const [order] = await loadOrders(container, [orderId])
    if (!order) return
    const tracking = (f.labels ?? [])
      .filter((l: any) => l?.tracking_number && String(l.tracking_number).trim())
      .map((l: any) => ({ number: String(l.tracking_number).trim(), url: l.tracking_url || null }))

    // What earlier emails for this fulfilment already said.
    const earlier: any[] = await container
      .resolve(Modules.NOTIFICATION)
      .listNotifications({ resource_id: order.id, resource_type: "order", template: ["order-dispatched", "order-tracking"], status: "success" } as any, { take: 100 })
      .catch(() => [])
    const mine = earlier.filter((n) => (n.data as any)?.fulfillment_id === f.id)
    const dispatchedBefore = mine.some((n) => n.template === "order-dispatched")
    const shown = new Set<string>(mine.flatMap((n) => ((n.data as any)?.tracking ?? []) as string[]))
    let trackingOnly = false
    let tracksToSend = tracking
    if (dispatchedBefore) {
      tracksToSend = tracking.filter((t: any) => !shown.has(t.number))
      if (!tracksToSend.length) return // nothing new to tell the shopper
      trackingOnly = true
    }

    const groupId = await groupIdOfOrder(container, order.id)
    const group = groupId ? await loadOrderGroup(container, groupId) : null
    const lang = shopperLang(order, await cartMetadata(container, group?.cart_id))
    const content = dispatched({
      lang,
      firstName: firstName(order),
      shopName: order.seller?.name || "CarsiPazar",
      orderNo: orderNo(order.display_id),
      items: (f.items ?? []).map((i: any) => {
        const line = (order.items ?? []).find((l: any) => l.id === i.line_item_id)
        const title = line ? [line.product_title || line.title, line.variant_title].filter(Boolean).join(", ") : i.title
        return { title, qty: toNumber(i.quantity) }
      }),
      tracking: tracksToSend,
      accountUrl: order.customer?.has_account && groupId ? `${urls().shopFor(lang)}/user/orders/${groupId}` : null,
      trackingOnly,
    })
    await sendEmail(container, {
      to: order.email,
      template: trackingOnly ? "order-tracking" : "order-dispatched",
      content,
      idempotencyKey: trackingOnly
        ? `order-tracking:${f.id}:${tracksToSend.map((t: any) => t.number).join(",")}`
        : `order-dispatched:${f.id}`,
      data: { order_id: order.id, fulfillment_id: f.id, lang, tracking: tracksToSend.map((t: any) => t.number) },
      resourceId: order.id,
      resourceType: "order",
    })
  })
}

export const config: SubscriberConfig = {
  event: ["order.fulfillment_created", "shipment.created"],
  context: { subscriberId: "carsipazar-email-order-dispatched" },
}
