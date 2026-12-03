import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { urls } from "../lib/email/config"
import { buyerOf, loadOrders, sellerLang, toAddress, toShopOrder } from "../lib/email/data"
import { safely, sendEmail } from "../lib/email/send"
import { sellerNewOrder } from "../lib/email/templates"

// "New order" to the shop that received it. Checkout emits order.placed once per shop order.
export default async function orderPlacedSellerEmail({ event, container }: SubscriberArgs<{ id: string }>) {
  await safely(container, "new order to shop", async () => {
    const [order] = await loadOrders(container, [event.data.id])
    if (!order?.seller?.email) return
    const lang = sellerLang(order.seller)
    const content = sellerNewOrder({ lang, shop: toShopOrder(order, lang), address: toAddress(order, lang), buyer: buyerOf(order), orderUrl: `${urls().vendor}/orders/${order.id}` })
    await sendEmail(container, {
      to: order.seller.email,
      template: "seller-new-order",
      content,
      idempotencyKey: `seller-new-order:${order.id}`,
      data: { order_id: order.id, seller_id: order.seller.id, lang },
      resourceId: order.id,
      resourceType: "order",
    })
  })
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "carsipazar-email-seller-new-order" },
}
