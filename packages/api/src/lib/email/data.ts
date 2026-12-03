import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { Lang, langOf, orderNo, toNumber } from "./format"
import type { Address, ShopOrder } from "./templates"

type Container = { resolve: (key: string) => any }

export const ORDER_FIELDS = [
  "id",
  "display_id",
  "email",
  "metadata",
  "currency_code",
  "total",
  "shipping_total",
  "discount_total",
  "status",
  "customer.id",
  "customer.has_account",
  "customer.first_name",
  "customer.metadata",
  "items.id",
  "items.title",
  "items.product_title",
  "items.variant_title",
  "items.product.metadata",
  "items.quantity",
  "items.subtotal",
  "shipping_methods.name",
  "shipping_methods.amount",
  "shipping_address.first_name",
  "shipping_address.last_name",
  "shipping_address.company",
  "shipping_address.address_1",
  "shipping_address.address_2",
  "shipping_address.city",
  "shipping_address.province",
  "shipping_address.postal_code",
  "shipping_address.country_code",
  "shipping_address.phone",
  "seller.id",
  "seller.name",
  "seller.email",
  "seller.metadata",
]

export async function loadOrders(container: Container, ids: string[]) {
  if (!ids.length) return []
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ORDER_FIELDS, filters: { id: ids } })
  return (data ?? []) as any[]
}

export async function loadOrderGroup(container: Container, id: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order_group", fields: ["id", "cart_id", "customer_id", "orders.id"], filters: { id } })
  return (data?.[0] ?? null) as any
}

export async function groupIdOfOrder(container: Container, orderId: string): Promise<string | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  try {
    const { data } = await query.graph({ entity: "order_group_order", fields: ["order_group_id"], filters: { order_id: orderId } })
    if (data?.[0]?.order_group_id) return data[0].order_group_id
  } catch {
    /* fall through */
  }
  try {
    const { data } = await query.graph({ entity: "order", fields: ["order_group.id"], filters: { id: orderId } })
    return data?.[0]?.order_group?.id ?? null
  } catch {
    return null
  }
}

export async function cartMetadata(container: Container, cartId?: string | null) {
  if (!cartId) return null
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  try {
    const { data } = await query.graph({ entity: "cart", fields: ["metadata"], filters: { id: cartId } })
    return (data?.[0]?.metadata ?? null) as Record<string, unknown> | null
  } catch {
    return null
  }
}

/** Shopper language: order metadata, then cart metadata, then customer metadata; "en" by default. */
export const shopperLang = (order: any, cartMeta?: Record<string, unknown> | null): Lang =>
  langOf(order?.metadata?.lang, cartMeta?.lang, order?.customer?.metadata?.lang)

export const sellerLang = (seller: any): Lang => langOf(seller?.metadata?.lang)

// Delivery option names the shop owner can see in the admin; Turkish emails show these translated.
const DELIVERY_NAMES_TR: Record<string, string> = {
  "standard delivery": "Standart teslimat",
  "express delivery": "Hızlı teslimat",
}
const deliveryName = (name: string, lang: Lang) => (lang === "tr" ? DELIVERY_NAMES_TR[name.trim().toLowerCase()] ?? name : name)

const titleFor = (meta: any, lang: Lang): string => {
  const v = meta?.[lang === "tr" ? "title_tr" : "title_en"]
  return typeof v === "string" ? v.trim() : ""
}

export function toShopOrder(order: any, lang: Lang = "en"): ShopOrder {
  const lines = (order.items ?? []).map((i: any) => ({
    // Turkish emails name the item by the product's Turkish title (metadata.title_tr) when it has one; English emails by the
    // English title (metadata.title_en, set by auto-translation for products a shop wrote in Turkish).
    title: titleFor(i.product?.metadata, lang) || i.product_title || i.title,
    variant: i.variant_title || null,
    qty: toNumber(i.quantity),
    lineTotal: toNumber(i.subtotal),
  }))
  const methods = order.shipping_methods ?? []
  return {
    shopName: order.seller?.name || "CarsiPazar",
    orderNo: orderNo(order.display_id),
    lines,
    deliveryName: methods.map((m: any) => m.name).filter(Boolean).map((n: string) => deliveryName(n, lang)).join(", ") || null,
    delivery: toNumber(order.shipping_total),
    itemsTotal: lines.reduce((a: number, l: any) => a + l.lineTotal, 0),
    discount: toNumber(order.discount_total),
    total: toNumber(order.total),
    currency: order.currency_code || "gbp",
  }
}

const COUNTRY: Record<Lang, Record<string, string>> = {
  en: { gb: "United Kingdom" },
  tr: { gb: "Birleşik Krallık" },
}

export function toAddress(order: any, lang: Lang = "en"): Address | null {
  const a = order?.shipping_address
  if (!a) return null
  const name = [a.first_name, a.last_name].filter(Boolean).join(" ")
  return {
    name,
    lines: [a.company, a.address_1, a.address_2, a.city, a.province, a.postal_code, COUNTRY[lang][(a.country_code || "").toLowerCase()] || (a.country_code || "").toUpperCase()]
      .map((x: any) => (x || "").trim())
      .filter(Boolean),
  }
}

export const firstName = (order: any) => order?.shipping_address?.first_name || order?.customer?.first_name || undefined

/** Who the shop delivers to: shown only in the shop's new-order email. */
export const buyerOf = (order: any) => ({
  name: [order?.shipping_address?.first_name, order?.shipping_address?.last_name].filter(Boolean).join(" ") || null,
  email: order?.email || null,
  phone: order?.shipping_address?.phone || null,
})
