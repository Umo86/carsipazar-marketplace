import { PayoutStatus } from "@mercurjs/types"
import { planCartPaymentSplit } from "@mercurjs/core/workflows/payment/utils/split-order-payment-group"
import { planOrderPayouts, planPayoutReversals } from "@mercurjs/core/workflows/payout/utils/payout-amounts"

// End-to-end money rules of a TWO-SHOP cart charged at checkout, run through Mercur core's REAL planning code
// (the same functions the checkout split, the 5-minute transfer job and the reversal job call). No Stripe here:
// what these plans decide is what the providers are then asked to do.

const n = (v: unknown) => Number(v)
const captured = (amount: number) => ({ id: `capt_${amount}`, amount })

// ---------------------------------------------------------------- checkout split
describe("checkout: one charge split into one captured payment per shop order", () => {
  const cartCollection = (over: Record<string, unknown> = {}) => ({
    id: "paycol_cart",
    currency_code: "gbp",
    metadata: {},
    payments: [{ id: "pay_cart", provider_id: "pp_stripe-connector_stripe", currency_code: "gbp", amount: 100, data: { id: "pi_1", latest_charge: "ch_1" }, captures: [captured(100)], refunds: [] }],
    ...over,
  })
  const shopA = { id: "order_A", status: "pending", total: 60, payment_collections: [] as any[] }
  const shopB = { id: "order_B", status: "pending", total: 40, payment_collections: [] as any[] }

  it("charged 100.00 for shop A (60.00) and shop B (40.00): each order gets exactly its share, nothing refunded", () => {
    const plan = planCartPaymentSplit(cartCollection() as any, [shopA, shopB] as any)
    expect(plan.payments.map((p: any) => [p.order_id, n(p.amount), p.data.latest_charge])).toEqual([
      ["order_A", 60, "ch_1"],
      ["order_B", 40, "ch_1"],
    ])
    expect(plan.captures.map((c: any) => n(c.amount))).toEqual([60, 40])
    expect(plan.refunds).toEqual([])
  })

  it("pence: 100.00 over three shops of 33.33/33.33/33.34 sums back to exactly 100.00", () => {
    const orders = [
      { id: "o1", status: "pending", total: 33.33 },
      { id: "o2", status: "pending", total: 33.33 },
      { id: "o3", status: "pending", total: 33.34 },
    ]
    const plan = planCartPaymentSplit(cartCollection() as any, orders as any)
    const shares = plan.captures.map((c: any) => Math.round(n(c.amount) * 100))
    expect(shares.reduce((a: number, b: number) => a + b, 0)).toBe(10000)
    expect(shares).toEqual([3333, 3333, 3334])
  })

  it("running the split again (the payment.captured subscriber races checkout) adds nothing and refunds nothing", () => {
    const withOwn = (o: any, amount: number) => ({
      ...o,
      payment_collections: [{ id: `paycol_${o.id}`, metadata: { cart_payment_collection_id: "paycol_cart" }, payments: [{ id: `pay_${o.id}`, captures: [captured(amount)] }] }],
    })
    const plan = planCartPaymentSplit(cartCollection({ metadata: { split_order_collections: true } }) as any, [withOwn(shopA, 60), withOwn(shopB, 40)] as any)
    expect(plan.collections).toEqual([])
    expect(plan.payments).toEqual([])
    expect(plan.captures).toEqual([])
    expect(plan.refunds).toEqual([])
  })

  it("shop B's order cancelled AFTER the split (its 40.00 refunded on its own payment): a re-run refunds nothing more", () => {
    const own = (o: any, amount: number, refunded = 0) => ({
      ...o,
      payment_collections: [
        { id: `paycol_${o.id}`, metadata: { cart_payment_collection_id: "paycol_cart" }, payments: [{ id: `pay_${o.id}`, captures: [captured(amount)], refunds: refunded ? [{ id: "ref_B", amount: refunded }] : [] }] },
      ],
    })
    const plan = planCartPaymentSplit(cartCollection({ metadata: { split_order_collections: true } }) as any, [
      own(shopA, 60),
      { ...own(shopB, 40, 40), status: "canceled", canceled_at: new Date() },
    ] as any)
    expect(plan.refunds).toEqual([]) // no second refund of shop B's share
    expect(plan.captures).toEqual([])
  })
})

// ---------------------------------------------------------------- transfers
const order = (over: Record<string, any> = {}) => ({
  id: "order_A",
  status: "pending",
  canceled_at: null,
  total: 60,
  currency_code: "gbp",
  items: [{ id: "item_A", quantity: 2 }],
  shipping_methods: [{ id: "ship_A" }],
  credit_lines: [],
  fulfillments: [{ canceled_at: null, shipped_at: null, delivered_at: null, items: [{ line_item_id: "item_A", quantity: 2 }] }],
  seller: { id: "sel_A", payout_account: { id: "pacc_A", payouts_enabled: true } },
  payment_collections: [{ payments: [{ id: "pay_A", amount: 60, captured_at: new Date(), canceled_at: null, data: { id: "pi_1", latest_charge: "ch_1" }, captures: [captured(60)], refunds: [] }] }],
  ...over,
})
const commission = [{ amount: 6, item_id: "item_A", shipping_method_id: null }] // 10%

describe("transfer decision per shop order", () => {
  it("fulfilled order of 60.00 with 6.00 commission: ONE transfer of 54.00 from charge ch_1", () => {
    const plan = planOrderPayouts({ orders: [order()] as any, payouts: [], commission_lines: commission as any, required_fulfillment_status: "fulfilled" })
    expect(plan.create).toHaveLength(1)
    expect(plan.create[0]).toMatchObject({ order_id: "order_A", status: PayoutStatus.PENDING, amount: 54, currency_code: "gbp" })
    expect(plan.create[0].data.source_payment).toEqual({ id: "pay_A", data: { id: "pi_1", latest_charge: "ch_1" } })
  })

  it("not fulfilled yet: held with amount 0 (nothing leaves the platform)", () => {
    const plan = planOrderPayouts({ orders: [order({ fulfillments: [] })] as any, payouts: [], commission_lines: commission as any, required_fulfillment_status: "fulfilled" })
    expect(plan.create[0]).toMatchObject({ status: PayoutStatus.ON_HOLD, amount: 0 })
  })

  it("the job runs again after the transfer was paid: nothing is created or updated (no double transfer)", () => {
    const paid = { id: "pout_A", order_id: "order_A", status: PayoutStatus.PAID, amount: 54, data: { provider: { id: "tr_1" } } }
    const plan = planOrderPayouts({ orders: [order()] as any, payouts: [paid] as any, commission_lines: commission as any, required_fulfillment_status: "fulfilled" })
    expect(plan.create).toEqual([])
    expect(plan.update).toEqual([])
  })

  it("a transfer that is still PROCESSING is not touched by another run either", () => {
    const busy = { id: "pout_A", order_id: "order_A", status: PayoutStatus.PROCESSING, amount: 54, data: {} }
    const plan = planOrderPayouts({ orders: [order()] as any, payouts: [busy] as any, commission_lines: commission as any, required_fulfillment_status: "fulfilled" })
    expect(plan.create).toEqual([])
    expect(plan.update).toEqual([])
  })

  it("shop order cancelled (its payment refunded): the held payout is aborted, never transferred", () => {
    const held = { id: "pout_A", order_id: "order_A", status: PayoutStatus.ON_HOLD, amount: 0, data: {} }
    const cancelled = order({
      status: "canceled",
      canceled_at: new Date(),
      fulfillments: [],
      payment_collections: [{ payments: [{ id: "pay_A", amount: 60, captured_at: new Date(), canceled_at: null, data: {}, captures: [captured(60)], refunds: [{ id: "ref_A", amount: 60 }] }] }],
    })
    const plan = planOrderPayouts({ orders: [cancelled] as any, payouts: [held] as any, commission_lines: commission as any, required_fulfillment_status: "fulfilled" })
    expect(plan.update[0]).toMatchObject({ status: PayoutStatus.ABORTED, amount: 0 })
  })

  it("partial refund of 20.00 BEFORE the transfer: transfer is 54.00 less the shop's share of the refund (18.00) = 36.00", () => {
    // Medusa books the refund as a credit line that lowers the order total (60 -> 40).
    const refunded = order({
      total: 40,
      credit_lines: [{ amount: 20, reference: "payment_collection" }],
      payment_collections: [{ payments: [{ id: "pay_A", amount: 60, captured_at: new Date(), canceled_at: null, data: {}, captures: [captured(60)], refunds: [{ id: "ref_1", amount: 20 }] }] }],
    })
    const plan = planOrderPayouts({ orders: [refunded] as any, payouts: [], commission_lines: commission as any, required_fulfillment_status: "fulfilled" })
    expect(plan.create[0]).toMatchObject({ status: PayoutStatus.PENDING, amount: 36 })
    expect(plan.create[0].data.absorbed_refund_ids).toEqual(["ref_1"])
    // ...and the reversal job then does NOT also take it back from the shop.
    const payout = { id: "pout_A", order_id: "order_A", status: PayoutStatus.PAID, data: { provider: { id: "tr_1" }, absorbed_refund_ids: ["ref_1"] }, reversals: [] }
    const rev = planPayoutReversals({ orders: [refunded] as any, payouts: [payout] as any, commission_lines: commission as any } as any)
    expect(rev.create).toEqual([])
  })

  it("never transfers more than was captured for that order, even if the order total later grows", () => {
    const grown = order({ total: 80 }) // e.g. an order edit after checkout; only 60 was charged for it
    const plan = planOrderPayouts({ orders: [grown] as any, payouts: [], commission_lines: commission as any, required_fulfillment_status: "fulfilled" })
    expect(n(plan.create[0].amount)).toBe(54) // 60 captured - 6 commission
  })

  it("KNOWN MERCUR RISK: one of two items fulfilled AND marked shipped counts as 'fulfilled' -> the whole order is paid", () => {
    // Mercur ranks partially_shipped above fulfilled. Operating rule until Mercur changes this: shops fulfil the
    // whole order in one go (or cancel what they cannot send BEFORE shipping). If this test starts failing after a
    // Mercur upgrade, the risk is gone: update deploy/STRIPE-SETUP.md section 8.
    const partial = order({ fulfillments: [{ canceled_at: null, shipped_at: new Date(), delivered_at: null, items: [{ line_item_id: "item_A", quantity: 1 }] }] })
    const plan = planOrderPayouts({ orders: [partial] as any, payouts: [], commission_lines: commission as any, required_fulfillment_status: "fulfilled" })
    expect(plan.create[0]).toMatchObject({ status: PayoutStatus.PENDING, amount: 54 })
  })
})

// ---------------------------------------------------------------- refund after the transfer
describe("refund AFTER the shop was paid", () => {
  const refundedAfter = order({
    total: 40,
    credit_lines: [{ amount: 20, reference: "payment_collection" }],
    payment_collections: [{ payments: [{ id: "pay_A", refunds: [{ id: "ref_late", amount: 20 }] }] }],
  })
  const paid = (reversals: any[] = []) => ({ id: "pout_A", order_id: "order_A", status: PayoutStatus.PAID, data: { provider: { id: "tr_1" }, absorbed_refund_ids: [] }, reversals })

  it("20.00 refunded on a 60.00 order with 6.00 commission: reverse 18.00 from the shop (platform gives back its 2.00)", () => {
    const plan = planPayoutReversals({ orders: [refundedAfter] as any, payouts: [paid()] as any, commission_lines: commission as any } as any)
    expect(plan.create).toHaveLength(1)
    expect(plan.create[0]).toMatchObject({ payout_id: "pout_A", refund_id: "ref_late", status: PayoutStatus.PENDING, amount: 18 })
  })

  it("the reversal job runs again after the reversal was paid: no second reversal", () => {
    const plan = planPayoutReversals({ orders: [refundedAfter] as any, payouts: [paid([{ id: "prev_1", refund_id: "ref_late", status: PayoutStatus.PAID }])] as any, commission_lines: commission as any } as any)
    expect(plan.create).toEqual([])
    expect(plan.update).toEqual([])
  })
})
