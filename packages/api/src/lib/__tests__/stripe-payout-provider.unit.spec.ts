import { PayoutProviderErrorCode } from "@mercurjs/types"
import { CarsiPazarStripePayoutProviderService } from "../../modules/stripe-payout/service"
import { CarsiPazarStripePaymentProviderService } from "../../modules/stripe-payment/service"
import { callsOf, makeFakeStripe, names } from "./fake-stripe"

const makePayout = (stripe: any, options: Record<string, unknown> = {}) => {
  const provider = new CarsiPazarStripePayoutProviderService({} as any, { apiKey: "sk_test_fake", webhookSecret: "whsec_fake", manualPayouts: true, ...options } as any)
  ;(provider as any).stripe_ = stripe
  return provider
}
const makePayment = (stripe: any) => {
  const provider = new CarsiPazarStripePaymentProviderService({} as any, { apiKey: "sk_test_fake", webhookSecret: "whsec_fake" })
  ;(provider as any).stripe_ = stripe
  return provider
}

const stripeAccount = (over: Record<string, unknown> = {}) => ({
  id: "acct_shop1",
  details_submitted: true,
  charges_enabled: false, // a transfers-only account never has charges enabled
  payouts_enabled: true,
  requirements: { currently_due: [], past_due: [], pending_verification: [] },
  capabilities: { transfers: "active" },
  ...over,
})

describe("payout provider: new shop accounts", () => {
  it("creates the account with controller properties and the transfers capability ONLY", async () => {
    const stripe = makeFakeStripe()
    const provider = makePayout(stripe)
    await provider.createAccount({
      country: "GB",
      metadata: { seller_id: "sel_1" },
      business_type: "individual",
      business_profile: { name: "Anatolia Home", url: "https://shop.example", support_email: "a@b.test", support_phone: null },
      context: { idempotency_key: "idem-1" },
    } as any)
    const [create] = callsOf(stripe, "accounts.create")
    const params = create.params[0]
    expect(params.type).toBeUndefined() // no legacy "express"
    expect(params.controller).toEqual({
      fees: { payer: "application" },
      losses: { payments: "application" },
      stripe_dashboard: { type: "express" },
      requirement_collection: "stripe",
    })
    expect(params.country).toBe("GB")
    expect(params.capabilities).toEqual({ transfers: { requested: true } })
    expect(JSON.stringify(params)).not.toContain("card_payments")
    expect(params.business_type).toBe("individual")
    expect(params.settings.payouts).toEqual({ debit_negative_balances: false, schedule: { interval: "manual" } })
    expect(create.params[1]).toEqual({ idempotencyKey: "idem-1" })
  })

  it("onboarding link: no capability update when transfers were already requested, never card_payments", async () => {
    const stripe = makeFakeStripe()
    const provider = makePayout(stripe)
    await provider.createOnboarding({ account: { id: "acct_shop1", data: { capabilities: { transfers: "inactive" } } }, refresh_url: "https://api/r", return_url: "https://v/stripe" } as any)
    expect(names(stripe)).toEqual(["accountLinks.create"])
    expect(callsOf(stripe, "accountLinks.create")[0].params[0]).toMatchObject({ account: "acct_shop1", type: "account_onboarding" })
  })

  it("onboarding link for an account without the capability requests transfers only", async () => {
    const stripe = makeFakeStripe()
    const provider = makePayout(stripe)
    await provider.createOnboarding({ account: { id: "acct_old", data: {} }, refresh_url: "r", return_url: "u" } as any)
    expect(callsOf(stripe, "accounts.update")[0].params[1]).toEqual({ capabilities: { transfers: { requested: true } } })
  })
})

describe("payout provider: when is a shop payable?", () => {
  it("transfers active, details in, payouts enabled, charges NOT enabled -> active", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount() })
    const res = await makePayout(stripe).retrieveAccount({ account: { id: "acct_shop1" } } as any)
    expect(res.status).toBe("active")
    expect(res.payouts_enabled).toBe(true)
  })

  it("card_payments does not matter: an old account with card_payments inactive but transfers active is payable", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount({ capabilities: { transfers: "active", card_payments: "inactive" } }) })
    const res = await makePayout(stripe).retrieveAccount({ account: { id: "acct_shop1" } } as any)
    expect(res.status).toBe("active")
  })

  it("an older account that has both capabilities active stays active", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount({ charges_enabled: true, capabilities: { transfers: "active", card_payments: "active" } }) })
    expect((await makePayout(stripe).retrieveAccount({ account: { id: "acct_shop1" } } as any)).status).toBe("active")
  })

  it("transfers still inactive -> restricted, and payouts_enabled is forced off so the payout is held", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount({ capabilities: { transfers: "pending" } }) })
    const res = await makePayout(stripe).retrieveAccount({ account: { id: "acct_shop1" } } as any)
    expect(res.status).toBe("restricted")
    expect(res.payouts_enabled).toBe(false)
  })

  it("details not yet submitted -> pending", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount({ details_submitted: false, payouts_enabled: false, capabilities: { transfers: "inactive" } }) })
    expect((await makePayout(stripe).retrieveAccount({ account: { id: "acct_shop1" } } as any)).status).toBe("pending")
  })
})

describe("payout provider: the transfer to a shop", () => {
  const input = (amount = 90) =>
    ({
      account: { id: "acct_shop1", data: {} },
      amount, // already "shop's order total minus commission", decided by Mercur
      currency_code: "gbp",
      source_payment: { id: "pay_1", data: { id: "pi_1", latest_charge: "ch_1" } },
      group: "order_1",
      metadata: { payout_id: "pout_1", order_id: "order_1" },
      context: { idempotency_key: "pout_1" },
    }) as any

  it("reads the account first, then sends LESS than the order total, from the charge (source_transaction)", async () => {
    // Order total 100.00, commission 10.00 -> Mercur asks for 90.00.
    const stripe = makeFakeStripe({ account: stripeAccount() })
    const res = await makePayout(stripe).createPayout(input(90))
    const order = names(stripe)
    expect(order.indexOf("accounts.retrieve")).toBeGreaterThanOrEqual(0)
    expect(order.indexOf("accounts.retrieve")).toBeLessThan(order.indexOf("transfers.create"))
    const [transfer] = callsOf(stripe, "transfers.create")
    expect(transfer.params[0]).toMatchObject({ amount: 9000, currency: "gbp", destination: "acct_shop1", source_transaction: "ch_1" })
    expect(transfer.params[0].application_fee_amount).toBeUndefined()
    // source_transaction already carries the group: no second transfer_group.
    expect(transfer.params[0].transfer_group).toBeUndefined()
    expect(transfer.params[1]).toEqual({ idempotencyKey: "pout_1" })
    expect(res.status).toBe("paid")
    expect(res.id).toBe("tr_1")
  })

  it("does NOT transfer while transfers are not active (retried on the next run, idempotency key kept)", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount({ capabilities: { transfers: "inactive" } }) })
    // UNKNOWN, not REFUSED: REFUSED would make Mercur drop the key, and an earlier attempt with that key may have
    // reached Stripe. Nothing is sent either way.
    await expect(makePayout(stripe).createPayout(input())).rejects.toMatchObject({ code: PayoutProviderErrorCode.UNKNOWN })
    expect(names(stripe)).toEqual(["transfers.list", "accounts.retrieve"])
  })

  it("does NOT transfer when the account has no transfers capability at all", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount({ capabilities: { card_payments: "active" } }) })
    await expect(makePayout(stripe).createPayout(input())).rejects.toThrow(/cannot receive transfers/)
    expect(callsOf(stripe, "transfers.create")).toHaveLength(0)
  })

  it("an account lookup that fails with a network error is an UNKNOWN outcome (same key on retry), and sends nothing", async () => {
    const stripe = makeFakeStripe()
    stripe.accounts.retrieve = async () => {
      throw Object.assign(new Error("socket hang up"), { type: "StripeConnectionError" })
    }
    await expect(makePayout(stripe).createPayout(input())).rejects.toMatchObject({ code: PayoutProviderErrorCode.UNKNOWN })
    expect(callsOf(stripe, "transfers.create")).toHaveLength(0)
  })
})

describe("payout provider: never pays the same payout twice", () => {
  const input = (amount = 90) =>
    ({
      account: { id: "acct_shop1", data: {} },
      amount,
      currency_code: "gbp",
      source_payment: { id: "pay_1", data: { id: "pi_1", latest_charge: "ch_1" } },
      group: "order_1",
      metadata: { payout_id: "pout_1", order_id: "order_1" },
      context: { idempotency_key: "pout_1:3" }, // a fresh key, e.g. after the old one expired or was dropped
    }) as any
  const earlier = { id: "tr_old", amount: 9000, currency: "gbp", destination: "acct_shop1", metadata: { payout_id: "pout_1", requested_amount: "90" } }

  it("a transfer for this payout already exists at Stripe: it is returned as paid and NO new transfer is made", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount(), existingTransfers: [{ id: "tr_other", destination: "acct_shop1", metadata: { payout_id: "pout_9" } }, earlier] })
    const res = await makePayout(stripe).createPayout(input(90))
    expect(res).toMatchObject({ id: "tr_old", status: "paid" })
    expect(callsOf(stripe, "transfers.create")).toHaveLength(0)
    expect(callsOf(stripe, "transfers.list")[0].params[0]).toMatchObject({ destination: "acct_shop1" })
  })

  it("it is returned even if the shop's transfers were switched off since (it is already paid)", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount({ capabilities: { transfers: "inactive" } }), existingTransfers: [earlier] })
    expect((await makePayout(stripe).createPayout(input(90))).id).toBe("tr_old")
    expect(callsOf(stripe, "transfers.create")).toHaveLength(0)
  })

  it("an earlier transfer for a DIFFERENT amount: stops for a person to reconcile, sends nothing", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount(), existingTransfers: [earlier] })
    await expect(makePayout(stripe).createPayout(input(72))).rejects.toThrow(/already transferred as tr_old/)
    expect(callsOf(stripe, "transfers.create")).toHaveLength(0)
  })

  it("Stripe cannot be asked (network): UNKNOWN, nothing sent", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount() })
    stripe.transfers.list = () => {
      throw Object.assign(new Error("socket hang up"), { type: "StripeConnectionError" })
    }
    await expect(makePayout(stripe).createPayout(input())).rejects.toMatchObject({ code: PayoutProviderErrorCode.UNKNOWN })
    expect(callsOf(stripe, "transfers.create")).toHaveLength(0)
  })

  it("transfers to OTHER payouts of the same shop do not block this one", async () => {
    const stripe = makeFakeStripe({ account: stripeAccount(), existingTransfers: [{ id: "tr_other", destination: "acct_shop1", metadata: { payout_id: "pout_2", requested_amount: "90" } }] })
    await makePayout(stripe).createPayout(input(90))
    expect(callsOf(stripe, "transfers.create")).toHaveLength(1)
  })
})

describe("money flow: charge, cancel, refund before and after the transfer", () => {
  it("cancelled shop order before any transfer: only a refund of that shop's share, no transfer or reversal", async () => {
    const stripe = makeFakeStripe()
    const payment = makePayment(stripe)
    // Order #2 of a two-shop cart (45.00) is cancelled after the 100.00 cart was charged.
    await payment.refundPayment({ amount: 45, data: { id: "pi_1", currency: "gbp" } } as any)
    expect(names(stripe)).toEqual(["refunds.create"])
    expect(callsOf(stripe, "refunds.create")[0].params[0]).toEqual({ amount: 4500, payment_intent: "pi_1" })
  })

  it("refund AFTER the transfer: the customer is refunded, then the shop's share of the refund is reversed", async () => {
    const stripe = makeFakeStripe()
    const payment = makePayment(stripe)
    const payout = makePayout(stripe)
    // 20.00 refunded on an order with 10% commission: the shop gives back 20.00 - 2.00 = 18.00.
    await payment.refundPayment({ amount: 20, data: { id: "pi_1", currency: "gbp" } } as any)
    await payout.reversePayout({
      payout: { id: "tr_1", data: { id: "tr_1", amount: 9000, currency: "gbp", requested_amount: "90" } },
      amount: 18,
      currency_code: "gbp",
      metadata: { payout_id: "pout_1", payout_reversal_id: "pourev_1", refund_id: "ref_1" },
      context: { idempotency_key: "pourev_1" },
    } as any)
    expect(names(stripe).filter((n) => /refunds\.create|createReversal/.test(n))).toEqual(["refunds.create", "transfers.createReversal"])
    expect(callsOf(stripe, "refunds.create")[0].params[0].amount).toBe(2000)
    const [reversal] = callsOf(stripe, "transfers.createReversal")
    expect(reversal.params[0]).toBe("tr_1")
    expect(reversal.params[1].amount).toBe(1800)
  })
})
