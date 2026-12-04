import { buildUnfulfilledEmail, findStaleOrders, unfulfilledAlertDays } from "../stripe-unfulfilled"

const now = new Date("2026-12-04T12:00:00Z")
const day = 24 * 3600 * 1000
const paid = { provider_id: "pp_stripe-connector_stripe", captured_at: "2026-11-01T00:00:00Z" }
const order = (over: Record<string, unknown> = {}) => ({
  id: "order_1",
  display_id: 12,
  created_at: new Date(now.getTime() - 20 * day).toISOString(),
  status: "pending",
  fulfillment_status: "not_fulfilled",
  total: 45,
  currency_code: "gbp",
  seller: { id: "sel_1", name: "Anatolia Home" },
  payment_collections: [{ payments: [paid] }],
  ...over,
})

describe("STRIPE_UNFULFILLED_ALERT_DAYS", () => {
  it("defaults to 14 and ignores nonsense", () => {
    expect(unfulfilledAlertDays(undefined)).toBe(14)
    expect(unfulfilledAlertDays("")).toBe(14)
    expect(unfulfilledAlertDays("abc")).toBe(14)
    expect(unfulfilledAlertDays("-3")).toBe(14)
    expect(unfulfilledAlertDays("0")).toBe(14)
    expect(unfulfilledAlertDays("2.5")).toBe(14)
    expect(unfulfilledAlertDays("21")).toBe(21)
  })
})

describe("unfulfilled order alert", () => {
  it("flags a paid order not dispatched after 14 days", () => {
    const rows = findStaleOrders([order()], now, 14)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ display_id: "#12", seller_name: "Anatolia Home", days_waiting: 20, total: "45.00", currency: "GBP" })
  })
  it("ignores recent, fulfilled, cancelled and unpaid orders", () => {
    const recent = order({ id: "a", created_at: new Date(now.getTime() - 3 * day).toISOString() })
    const shipped = order({ id: "b", fulfillment_status: "shipped" })
    const cancelled = order({ id: "c", status: "canceled", canceled_at: now.toISOString() })
    const unpaid = order({ id: "d", payment_collections: [{ payments: [{ provider_id: "pp_stripe-connector_stripe", captured_at: null, captures: [] }] }] })
    const otherProvider = order({ id: "e", payment_collections: [{ payments: [{ provider_id: "pp_system_default", captured_at: "2026-11-01" }] }] })
    expect(findStaleOrders([recent, shipped, cancelled, unpaid, otherProvider], now, 14)).toEqual([])
  })
  it("the email says the shop is NOT paid, and escapes shop names", () => {
    const rows = findStaleOrders([order({ seller: { id: "s", name: "<b>Evil</b>" } })], now, 14)
    const mail = buildUnfulfilledEmail(rows, 14, "https://x.test/admin")
    expect(mail.text).toContain("NOT paid")
    expect(mail.html).not.toContain("<b>Evil</b>")
    expect(mail.subject).toContain("1 paid order")
  })
})

import { buildChargesWithoutOrderEmail, findChargesWithoutOrder } from "../stripe-unfulfilled"

describe("card charged but no order", () => {
  const pay = (over: Record<string, unknown> = {}) => ({ id: "pay_1", amount: 100, currency_code: "gbp", captured_at: "2026-12-03T10:00:00Z", payment_collection_id: "pc_1", data: { id: "pi_1" }, refunds: [], ...over })
  const carts = new Map([["pc_1", "cart_1"]])

  it("lists a captured cart payment whose cart has no order", () => {
    const rows = findChargesWithoutOrder([pay()], carts, new Set())
    expect(rows).toEqual([{ payment_id: "pay_1", payment_intent: "pi_1", amount: "100.00", currency: "GBP", charged_at: "2026-12-03 10:00 UTC", cart_id: "cart_1" }])
    expect(buildChargesWithoutOrderEmail(rows).subject).toContain("1 card payment")
  })
  it("ignores carts that have an order, fully refunded charges, and per-order payments (not linked to a cart)", () => {
    expect(findChargesWithoutOrder([pay()], carts, new Set(["cart_1"]))).toEqual([])
    expect(findChargesWithoutOrder([pay({ refunds: [{ amount: 100 }] })], carts, new Set())).toEqual([])
    expect(findChargesWithoutOrder([pay({ payment_collection_id: "pc_order_A" })], carts, new Set())).toEqual([])
  })
  it("a partly refunded orphan shows what is still to refund", () => {
    expect(findChargesWithoutOrder([pay({ refunds: [{ amount: 30 }] })], carts, new Set())[0].amount).toBe("70.00")
  })
})
