/**
 * How CarsiPazar creates a shop's Stripe connected account (kept separate from the provider class so it can be
 * unit-tested without Stripe).
 *
 * Marketplace shops never take card payments themselves: the platform charges the shopper and then TRANSFERS the
 * shop's share. So a shop's account only needs the `transfers` capability. Asking for `card_payments` as well
 * (the connector's default) makes Stripe's onboarding form longer (business website, product description,
 * statement descriptor and so on) for no benefit.
 *
 * Instead of the legacy `type: "express"` the account is described with Stripe's controller properties. This
 * set is exactly the old "Express" behaviour:
 *   - the platform pays Stripe's fees                      (fees.payer = application)
 *   - the platform is liable for negative balances         (losses.payments = application)
 *   - shops get the light Express dashboard                (stripe_dashboard.type = express)
 *   - Stripe collects identity and bank details (hosted)   (requirement_collection = stripe)
 */

export const TRANSFERS_ONLY_CAPABILITIES = { transfers: { requested: true } } as const

export const CONNECTED_ACCOUNT_CONTROLLER = {
  fees: { payer: "application" },
  losses: { payments: "application" },
  stripe_dashboard: { type: "express" },
  requirement_collection: "stripe",
} as const

export type ConnectedAccountInput = {
  country: string
  metadata?: Record<string, string>
  business_type?: string | null
  business_profile?: {
    name?: string | null
    url?: string | null
    support_email?: string | null
    support_phone?: string | null
  } | null
}

/** The parameters of `stripe.accounts.create` for a new shop. */
export function buildConnectedAccountParams(input: ConnectedAccountInput, opts: { manualPayouts?: boolean } = {}) {
  return {
    controller: { ...CONNECTED_ACCOUNT_CONTROLLER },
    country: input.country,
    metadata: input.metadata,
    capabilities: { ...TRANSFERS_ONLY_CAPABILITIES },
    ...(input.business_type ? { business_type: input.business_type } : {}),
    ...(input.business_profile
      ? {
          business_profile: {
            name: input.business_profile.name ?? undefined,
            url: input.business_profile.url ?? undefined,
            support_email: input.business_profile.support_email ?? undefined,
            support_phone: input.business_profile.support_phone ?? undefined,
          },
        }
      : {}),
    settings: {
      payouts: {
        debit_negative_balances: false,
        // Bank payouts are made by the connector's nightly settlement, not by Stripe's own schedule.
        ...(opts.manualPayouts ? { schedule: { interval: "manual" } } : {}),
      },
    },
  }
}

/** True when Stripe says this connected account can receive transfers from the platform. */
export function canReceiveTransfers(account: { capabilities?: Record<string, unknown> | null } | null | undefined): boolean {
  return account?.capabilities?.transfers === "active"
}
