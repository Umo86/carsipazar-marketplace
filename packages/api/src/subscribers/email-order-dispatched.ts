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
    fields: ["id", "shipped_at", "canceled_at", "labels.tracking_number", "labels.tracking_url", "items.title", "items.quantity", "items.line_item_id", "order.id"],
    filters: { id },
  })
  return (data?.[0] ?? null) as any
}

/**
 * A shop fulfilled (sent) items: "your order is on its way", with tracking when the shop added it.
 * order.fulfillment_created -> the dispatched email (once per fulfilment).
 * shipment.created          -> a tracking email, only when tracking exists and the dispatched email
 *                              did not already carry it (once per fulfilment).
 */
export default async function orderDispatchedEmail({ event, container }: SubscriberArgs<Payload>) {
  await safely(container, "dispatched", async () => {
    if (event.data.no_notification) return
    const isShipment = event.name === "shipment.created"
    const fulfillmentId = isShipment ? event.data.id : event.data.fulfillment_id
    if (!fulfillmentId) return
    const f = await loadFulfillment(container, fulfillmentId)
    if (!f || f.canceled_at) return
    const orderId = event.data.order_id || f.order?.id
    if (!orderId) return
    const [order] = await loadOrders(container, [orderId])
    if (!order) return
    const tracking = (f.labels ?? [])
      .filter((l: any) => l?.tracking_number && String(l.tracking_number).trim())
      .map((l: any) => ({ number: String(l.tracking_number).trim(), url: l.tracking_url || null }))
    if (isShipment && !tracking.length) return
    if (isShipment) {
      // Skip when the dispatched email for this fulfilment already listed the same tracking numbers.
      const sent = await container
        .resolve(Modules.NOTIFICATION)
        .listNotifications({ idempotency_key: `order-dispatched:${f.id}` } as any)
        .catch(() => [])
      const before = ((sent?.[0]?.data as any)?.tracking ?? []).join(",")
      if (sent?.[0] && before === tracking.map((t: any) => t.number).join(",")) return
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
      tracking,
      accountUrl: order.customer?.has_account && groupId ? `${urls().shop}/user/orders/${groupId}` : null,
      trackingOnly: isShipment,
    })
    await sendEmail(container, {
      to: order.email,
      template: isShipment ? "order-tracking" : "order-dispatched",
      content,
      // A tracking email is only worth sending when the dispatched email did not already show it.
      idempotencyKey: isShipment ? `order-tracking:${f.id}:${tracking.map((t: any) => t.number).join(",")}` : `order-dispatched:${f.id}`,
      data: { order_id: order.id, fulfillment_id: f.id, lang, tracking: tracking.map((t: any) => t.number) },
      resourceId: order.id,
      resourceType: "order",
    })
  })
}

export const config: SubscriberConfig = {
  event: ["order.fulfillment_created", "shipment.created"],
  context: { subscriberId: "carsipazar-email-order-dispatched" },
}
