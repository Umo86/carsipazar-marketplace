import { StripeConnectorPaymentProviderService } from "@mercurjs/stripe-connector-plugin/providers/payment-stripe"

/**
 * CarsiPazar's payment provider: Mercur's Stripe connector provider, with ONE change.
 *
 * The shopper's card is CHARGED when the order is placed (PaymentIntent `capture_method: "automatic"`),
 * not just authorised. The money then sits on the platform's Stripe account until each shop has dispatched;
 * only then is that shop's share (order total minus commission) transferred to the shop
 * (the payout provider does that, with the charge as `source_transaction`).
 *
 * Why: a card authorisation expires after about 7 days. With the connector's default (authorise now, capture
 * once every shop has dispatched) one slow shop could make the platform lose the payment.
 *
 * How it plugs into Medusa / Mercur (nothing else had to change):
 *  - `authorizePayment` is the base Stripe provider's: a PaymentIntent that is `succeeded` is reported as
 *    CAPTURED. Medusa's payment module then records the capture itself (no call to `capturePayment` at Stripe),
 *    and Mercur's checkout splits the captured charge into one captured payment per shop order
 *    (`splitCapturedCartPaymentWorkflow`), exactly as it does after a manual capture.
 *  - Refunds / cancellations use the base `refundPayment` (a partial Stripe refund on the platform charge).
 *    Mercur then either deducts the refund from the shop's not-yet-sent payout, or reverses part of the
 *    shop's transfer if it was already sent (see deploy/STRIPE-SETUP.md).
 *  - The connector's capture job (every 5 minutes, "payout-validate-captures") only looks at payments that
 *    are still authorised and not captured. With automatic capture there are none, so it does nothing.
 *    It still protects any older, manually-captured authorisation.
 *
 * The provider keeps the SAME identifier ("stripe-connector") and is registered under the same id ("stripe"),
 * so it is still `pp_stripe-connector_stripe` and stored payment sessions keep working.
 */
export class CarsiPazarStripePaymentProviderService extends StripeConnectorPaymentProviderService {
  // Must stay identical to the parent's: it is part of the provider id (pp_stripe-connector_stripe).
  static identifier = "stripe-connector"

  /** Default capture method for new PaymentIntents. */
  get paymentIntentOptions() {
    return { capture_method: "automatic" as const }
  }

  /**
   * The parent forces `capture_method: "manual"` in the data it hands to the base class. This is the one
   * place where the PaymentIntent parameters are built, so the capture method is decided here.
   * It also passes `transfer_group` (the cart id, which the parent already puts in the data but the base
   * class drops) so that every payment and transfer of one purchase is grouped together in Stripe's Dashboard.
   */
  normalizePaymentIntentParameters(extra?: Record<string, unknown>) {
    const params = super.normalizePaymentIntentParameters(extra) as Record<string, unknown>
    params.capture_method = "automatic"
    if (typeof extra?.transfer_group === "string" && extra.transfer_group) {
      params.transfer_group = extra.transfer_group
    }
    return params
  }
}

export default CarsiPazarStripePaymentProviderService
