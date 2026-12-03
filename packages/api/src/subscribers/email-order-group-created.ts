import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { urls } from "../lib/email/config"
import { cartMetadata, firstName, loadOrderGroup, loadOrders, shopperLang, toAddress, toShopOrder } from "../lib/email/data"
import { safely, sendEmail } from "../lib/email/send"
import { orderConfirmation } from "../lib/email/templates"
import { toNumber } from "../lib/email/format"

// One confirmation to the shopper per purchase (order group), listing every shop's order.
export default async function orderGroupCreatedEmail({ event, container }: SubscriberArgs<{ id: string }>) {
  await safely(container, "order confirmation", async () => {
    const group = await loadOrderGroup(container, event.data.id)
    if (!group) return
    const orders = await loadOrders(container, (group.orders ?? []).map((o: any) => o.id))
    if (!orders.length) return
    orders.sort((a, b) => toNumber(a.display_id) - toNumber(b.display_id))
    const first = orders[0]
    const lang = shopperLang(first, await cartMetadata(container, group.cart_id))
    const shops = orders.map((o) => toShopOrder(o, lang))
    const content = orderConfirmation({
      lang,
      firstName: firstName(first),
      shops,
      grandTotal: shops.reduce((a, s) => a + s.total, 0),
      currency: first.currency_code || "gbp",
      address: toAddress(first, lang),
      accountUrl: first.customer?.has_account ? `${urls().shopFor(lang)}/user/orders/${group.id}` : null,
    })
    await sendEmail(container, {
      to: first.email,
      template: "order-confirmation",
      content,
      idempotencyKey: `order-confirmation:${group.id}`,
      data: { order_group_id: group.id, order_ids: orders.map((o) => o.id), lang },
      resourceId: group.id,
      resourceType: "order_group",
    })
  })
}

export const config: SubscriberConfig = {
  event: "order_group.created",
  context: { subscriberId: "carsipazar-email-order-confirmation" },
}
