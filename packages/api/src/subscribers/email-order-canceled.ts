import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { urls } from "../lib/email/config"
import { cartMetadata, firstName, groupIdOfOrder, loadOrderGroup, loadOrders, sellerLang, shopperLang } from "../lib/email/data"
import { orderNo } from "../lib/email/format"
import { safely, sendEmail } from "../lib/email/send"
import { orderCanceledShop, orderCanceledShopper } from "../lib/email/templates"

// Order cancelled: one email to the shopper and one to the shop.
export default async function orderCanceledEmail({ event, container }: SubscriberArgs<{ id: string }>) {
  await safely(container, "order cancelled", async () => {
    const [order] = await loadOrders(container, [event.data.id])
    if (!order) return
    const groupId = await groupIdOfOrder(container, order.id)
    const group = groupId ? await loadOrderGroup(container, groupId) : null
    const lang = shopperLang(order, await cartMetadata(container, group?.cart_id))
    const shopName = order.seller?.name || "CarsiPazar"
    const no = orderNo(order.display_id)
    await sendEmail(container, {
      to: order.email,
      template: "order-canceled-shopper",
      content: orderCanceledShopper({
        lang,
        firstName: firstName(order),
        shopName,
        orderNo: no,
        accountUrl: order.customer?.has_account && groupId ? `${urls().shopFor(lang)}/user/orders/${groupId}` : null,
      }),
      idempotencyKey: `order-canceled-shopper:${order.id}`,
      data: { order_id: order.id, lang },
      resourceId: order.id,
      resourceType: "order",
    })
    if (order.seller?.email) {
      await sendEmail(container, {
        to: order.seller.email,
        template: "order-canceled-shop",
        content: orderCanceledShop({ lang: sellerLang(order.seller), shopName, orderNo: no, orderUrl: `${urls().vendor}/orders/${order.id}` }),
        idempotencyKey: `order-canceled-shop:${order.id}`,
        data: { order_id: order.id, seller_id: order.seller.id },
        resourceId: order.id,
        resourceType: "order",
      })
    }
  })
}

export const config: SubscriberConfig = {
  event: "order.canceled",
  context: { subscriberId: "carsipazar-email-order-canceled" },
}
