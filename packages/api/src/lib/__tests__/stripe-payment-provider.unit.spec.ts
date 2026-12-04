import { CarsiPazarStripePaymentProviderService } from "../../modules/stripe-payment/service"
import { callsOf, makeFakeStripe, names } from "./fake-stripe"

const make = (stripe: any) => {
  const provider = new CarsiPazarStripePaymentProviderService({} as any, { apiKey: "sk_test_fake", webhookSecret: "whsec_fake" })
  ;(provider as any).stripe_ = stripe
  return provider
}

describe("payment provider: charge at checkout", () => {
  it("keeps the connector's provider identifier (pp_stripe-connector_stripe)", () => {
    expect(CarsiPazarStripePaymentProviderService.identifier).toBe("stripe-connector")
  })

  it("creates the PaymentIntent with AUTOMATIC capture and groups it by cart", async () => {
    const stripe = makeFakeStripe()
    const out = await make(stripe).initiatePayment({
      currency_code: "gbp",
      amount: 100,
      data: { session_id: "payses_1", cart_id: "cart_1" },
      context: { idempotency_key: "k1" },
    } as any)
    const [create] = callsOf(stripe, "paymentIntents.create")
    expect(create.params[0].capture_method).toBe("automatic")
    expect(create.params[0].amount).toBe(10000) // pence
    expect(create.params[0].currency).toBe("gbp")
    expect(create.params[0].transfer_group).toBe("cart_1")
    expect(create.params[0].metadata).toMatchObject({ mercur_cart_id: "cart_1", session_id: "payses_1" })
    expect(out.id).toBe("pi_1")
  })

  it("a caller cannot switch it back to manual capture", async () => {
    const stripe = makeFakeStripe()
    await make(stripe).initiatePayment({ currency_code: "gbp", amount: 5, data: { session_id: "s", cart_id: "c", capture_method: "manual" } } as any)
    expect(callsOf(stripe, "paymentIntents.create")[0].params[0].capture_method).toBe("automatic")
  })

  it("authorizePayment reports a succeeded PaymentIntent as CAPTURED (Medusa records the capture itself)", async () => {
    const stripe = makeFakeStripe({ paymentIntent: { id: "pi_1", status: "succeeded", amount: 10000, currency: "gbp", latest_charge: "ch_1" } })
    const res = await make(stripe).authorizePayment({ data: { id: "pi_1" } } as any)
    expect(res.status).toBe("captured")
    // No capture call at Stripe is ever made.
    expect(names(stripe)).not.toContain("paymentIntents.capture")
  })

  it("an older manual-capture authorisation (requires_capture) is still reported as AUTHORIZED", async () => {
    const stripe = makeFakeStripe({ paymentIntent: { id: "pi_old", status: "requires_capture", amount: 10000, currency: "gbp" } })
    const res = await make(stripe).authorizePayment({ data: { id: "pi_old" } } as any)
    expect(res.status).toBe("authorized")
  })

  it("a payment still waiting for 3-D Secure is not captured", async () => {
    const stripe = makeFakeStripe({ paymentIntent: { id: "pi_3ds", status: "requires_action", amount: 10000, currency: "gbp" } })
    const res = await make(stripe).authorizePayment({ data: { id: "pi_3ds" } } as any)
    expect(res.status).toBe("requires_more")
  })

  it("a declined card is an error, not a capture", async () => {
    const stripe = makeFakeStripe({ paymentIntent: { id: "pi_x", status: "requires_payment_method", last_payment_error: { code: "card_declined" }, amount: 1, currency: "gbp" } })
    const res = await make(stripe).authorizePayment({ data: { id: "pi_x" } } as any)
    expect(res.status).toBe("error")
  })

  it("a partial refund (one shop's order) is a partial Stripe refund of the platform charge", async () => {
    const stripe = makeFakeStripe()
    await make(stripe).refundPayment({ amount: 40, data: { id: "pi_1", currency: "gbp" }, context: { idempotency_key: "r1" } } as any)
    const [refund] = callsOf(stripe, "refunds.create")
    expect(refund.params[0]).toEqual({ amount: 4000, payment_intent: "pi_1" })
  })
})
