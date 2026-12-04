import { PayoutStatus } from "@mercurjs/types"
import { decideOrderPayout, decideReversal } from "@mercurjs/core/workflows/payout/utils/payout-amounts"
import { actionFor } from "../../../node_modules/@mercurjs/stripe-connector-plugin/.medusa/server/src/workflows/captures/utils/capture-action"

// These are the rules Mercur core applies to OUR charge-then-transfer flow. They are tested here so a
// Mercur upgrade that changes them is noticed.

const base = {
  order: { seller_id: "sel_1", status: "completed", canceled_at: null, fulfillment_status: "shipped", total: 100, currency_code: "gbp" },
  account: { id: "acct_1", payouts_enabled: true },
  payment: { id: "pay_1", captured: true, canceled: false, fully_refunded: false, data: {} },
  commission_total: 10,
  required_fulfillment_status: "shipped" as any,
}

describe("when is a shop paid?", () => {
  it("captured payment + shipped order: transfers the total MINUS commission (90 of 100)", () => {
    const d = decideOrderPayout(base as any)
    expect(d.status).toBe(PayoutStatus.PENDING)
    expect(Number(d.amount)).toBe(90)
  })

  it("not shipped yet: nothing is sent, the money stays on the platform", () => {
    const d = decideOrderPayout({ ...base, order: { ...base.order, fulfillment_status: "not_fulfilled" } } as any)
    expect(d.status).toBe(PayoutStatus.ON_HOLD)
    expect(Number(d.amount)).toBe(0)
  })

  it("cancelled order: never transferred (aborted)", () => {
    const d = decideOrderPayout({ ...base, order: { ...base.order, status: "canceled", canceled_at: new Date() } } as any)
    expect(d.status).toBe(PayoutStatus.ABORTED)
  })

  it("payment cancelled or fully refunded before dispatch: never transferred", () => {
    expect(decideOrderPayout({ ...base, payment: { ...base.payment, canceled: true } } as any).status).toBe(PayoutStatus.ABORTED)
    expect(decideOrderPayout({ ...base, payment: { ...base.payment, fully_refunded: true } } as any).status).toBe(PayoutStatus.ABORTED)
  })

  it("account not payable (our transfers check feeds payouts_enabled): held, retried on the next run", () => {
    const d = decideOrderPayout({ ...base, account: { id: "acct_1", payouts_enabled: false } } as any)
    expect(d.status).toBe(PayoutStatus.ON_HOLD)
  })

  it("never pays out more than the money actually captured", () => {
    const d = decideOrderPayout({ ...base, captured_total: 60 } as any)
    expect(Number(d.amount)).toBe(50) // 60 captured - 10 commission
  })
})

describe("refund after the transfer", () => {
  const payout = { id: "pout_1", status: PayoutStatus.PAID, provider_payout_id: "tr_1" }

  it("20 refunded on a 100 order with 10 commission: the shop gives back 18 (its share), platform keeps 2 less", () => {
    const d = decideReversal({ refund_id: "ref_1", refund_amount: 20, refund_canceled: false, order_total: 100, commission_total: 10, currency_code: "gbp", payout })
    expect(d.status).toBe(PayoutStatus.PENDING)
    expect(Number(d.amount)).toBe(18)
  })

  it("refund before the payout exists / is paid: no reversal yet (the refund simply came out of the platform's balance)", () => {
    const d = decideReversal({ refund_id: "ref_1", refund_amount: 20, refund_canceled: false, order_total: 100, commission_total: 10, currency_code: "gbp", payout: null })
    expect(d.status).toBe(PayoutStatus.ON_HOLD)
  })
})

describe("the ~6 day auto-capture cron", () => {
  it("does nothing to a payment that was already captured at checkout", () => {
    // Rows are only READY/CANCELABLE/FAILED while an authorisation is waiting. A captured payment is never in that set.
    expect(actionFor({ status: "captured" } as any)).toBeNull()
    expect(actionFor({ status: "canceled" } as any)).toBeNull()
  })
})
