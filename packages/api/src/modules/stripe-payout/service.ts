import { PayoutProviderError, PayoutProviderErrorCode, PayoutStatus } from "@mercurjs/types"
import type { AccountOutput, CreateAccountInput, CreateOnboardingInput, CreatePayoutInput } from "@mercurjs/types"
import { StripeConnectPayoutProviderService } from "@mercurjs/stripe-connector-plugin/providers/payout-stripe-connect"
import {
  TRANSFERS_ONLY_CAPABILITIES,
  buildConnectedAccountParams,
  canReceiveTransfers,
} from "../../lib/stripe-connected-account"

/** How many of a shop's most recent transfers are checked for an earlier transfer of the same payout. */
const MAX_TRANSFERS_SCANNED = 1000

type StripeAccountLike = { capabilities?: Record<string, unknown> | null; payouts_enabled?: boolean }

/**
 * CarsiPazar's payout provider: Mercur's Stripe Connect provider with three changes. Same identifier
 * ("stripe-connect") and registration id ("stripe"), so it is still `pop_stripe-connect_stripe` and the
 * accounts already stored keep working.
 *
 * 1. NEW shop accounts ask for the `transfers` capability only (no `card_payments`) and are described with
 *    Stripe's controller properties instead of `type: "express"` (see lib/stripe-connected-account.ts).
 *    Onboarding links never add `card_payments` either. Accounts that were already created with
 *    `card_payments` keep working unchanged.
 * 2. An account only counts as "can be paid" when Stripe says `capabilities.transfers === "active"`.
 *    - Defaults for `accountValidation` are `requiredCapabilities: ["transfers"]` and `chargesEnabled: false`
 *      (a transfers-only account has charges_enabled=false, so the connector's default would never call it active).
 *    - `payouts_enabled` on the stored account is forced to false while transfers are not active, so Mercur
 *      holds the shop's payout ("on hold: account payouts disabled") and re-decides it on every run.
 * 3. Before EVERY transfer the account is read from Stripe again and the transfer is only sent when transfers
 *    are active. If not, no transfer is created: the payout is marked failed (reason "provider_error"), is
 *    retried automatically on the next run (every 5 minutes) and appears in the connector's daily "failed
 *    operations" email (STRIPE_ALERT_EMAIL).
 *    These refusals are reported as UNKNOWN, not REFUSED, on purpose: REFUSED makes Mercur throw away the
 *    payout's idempotency key, and if an EARLIER attempt with that key did reach Stripe (a timeout), the next
 *    attempt with a fresh key would pay the shop twice. Keeping the key is always safe when nothing was sent.
 * 4. Before every transfer Stripe is also asked whether a transfer for this payout (metadata.payout_id) already
 *    exists. If it does, that transfer is returned instead of sending a second one. This covers the cases the
 *    idempotency key cannot: keys expire after 24 hours, and Mercur drops the key when Stripe answers a
 *    retried request with an error.
 *
 * Everything else (transfer with source_transaction, reversals, webhooks, settlements) is the connector's.
 */
export class CarsiPazarStripePayoutProviderService extends StripeConnectPayoutProviderService {
  static identifier = "stripe-connect"
  static _isPayoutProvider = true

  constructor(cradle: Record<string, unknown>, options: ConstructorParameters<typeof StripeConnectPayoutProviderService>[1]) {
    super(cradle, {
      ...options,
      accountValidation: {
        chargesEnabled: false,
        requiredCapabilities: ["transfers"],
        ...(options?.accountValidation ?? {}),
      },
    })
  }

  protected normalizeAccount(account: Parameters<StripeConnectPayoutProviderService["normalizeAccount"]>[0]): AccountOutput {
    const normalized = super.normalizeAccount(account)
    if (normalized.payouts_enabled && !canReceiveTransfers(account as StripeAccountLike)) {
      normalized.payouts_enabled = false
    }
    return normalized
  }

  async createAccount(input: CreateAccountInput): Promise<AccountOutput> {
    const params = buildConnectedAccountParams(input as any, { manualPayouts: !!this.options_.manualPayouts })
    const account = await this.stripe_.accounts.create(params as any, {
      idempotencyKey: input.context?.idempotency_key,
    })
    return this.normalizeAccount(account)
  }

  async createOnboarding(input: CreateOnboardingInput) {
    const capabilities = ((input.account.data ?? {}) as { capabilities?: Record<string, unknown> }).capabilities
    if (!capabilities || !("transfers" in capabilities)) {
      await this.stripe_.accounts.update(input.account.id, { capabilities: { ...TRANSFERS_ONLY_CAPABILITIES } })
    }
    const link = await this.stripe_.accountLinks.create({
      account: input.account.id,
      refresh_url: input.refresh_url,
      return_url: input.return_url,
      type: "account_onboarding",
    })
    return {
      url: link.url,
      expires_at: link.expires_at ? new Date(link.expires_at * 1000) : null,
      data: link as unknown as Record<string, unknown>,
    }
  }

  async createPayout(input: CreatePayoutInput) {
    const existing = await this.findExistingTransfer(input)
    if (existing) return existing
    await this.assertTransfersActive(input.account.id)
    return await super.createPayout(input)
  }

  /**
   * A transfer already made for this payout (same metadata.payout_id), if any. Never sends money.
   * Same amount: it is returned as the payout's result (status paid). Different amount: it stops with an error
   * so a person reconciles it (the payout stays failed and shows in the daily failed-operations email).
   */
  protected async findExistingTransfer(input: CreatePayoutInput) {
    const payoutId = (input.metadata as Record<string, unknown> | undefined)?.payout_id
    if (typeof payoutId !== "string" || !payoutId) return null
    let found: any = null
    try {
      let scanned = 0
      for await (const transfer of this.stripe_.transfers.list({ destination: input.account.id, limit: 100 }) as any) {
        if (transfer?.metadata?.payout_id === payoutId) {
          found = transfer
          break
        }
        if (++scanned >= MAX_TRANSFERS_SCANNED) break
      }
    } catch (error) {
      throw new PayoutProviderError(
        `Could not check Stripe for an earlier transfer of payout ${payoutId}: ${(error as Error)?.message ?? String(error)}. Nothing was sent; it will be retried.`,
        { code: PayoutProviderErrorCode.UNKNOWN }
      )
    }
    if (!found) return null
    const requested = Number(found.metadata?.requested_amount)
    if (Number.isFinite(requested) && requested !== Number(input.amount)) {
      throw new PayoutProviderError(
        `Payout ${payoutId} was already transferred as ${found.id} for ${requested} ${String(input.currency_code).toUpperCase()}, ` +
          `but it is now due as ${input.amount}. No second transfer was sent: please reconcile it by hand.`,
        { code: PayoutProviderErrorCode.UNKNOWN }
      )
    }
    return {
      id: found.id as string,
      status: PayoutStatus.PAID,
      data: {
        ...(found as Record<string, unknown>),
        requested_amount: String(input.amount),
        requested_currency: input.currency_code,
        settled_rate: null,
        reconciled_existing_transfer: true,
      },
    }
  }

  /** Reads the account from Stripe and refuses to continue unless it can receive transfers. */
  protected async assertTransfersActive(accountId: string): Promise<void> {
    let account: StripeAccountLike
    try {
      account = (await this.stripe_.accounts.retrieve(accountId)) as unknown as StripeAccountLike
    } catch (error) {
      // Could not read the account: outcome unknown, nothing was sent, try again with the same key.
      // UNKNOWN (not REFUSED) keeps the payout's idempotency key: see point 3 above.
      throw new PayoutProviderError(
        `Could not check Stripe account ${accountId} before the transfer: ${(error as Error)?.message ?? String(error)}. Nothing was sent; it will be retried.`,
        { code: PayoutProviderErrorCode.UNKNOWN }
      )
    }
    if (!canReceiveTransfers(account)) {
      const state = String(account.capabilities?.transfers ?? "missing")
      throw new PayoutProviderError(
        `Transfer not sent: Stripe account ${accountId} cannot receive transfers yet (transfers capability is "${state}"). It will be retried.`,
        { code: PayoutProviderErrorCode.UNKNOWN }
      )
    }
  }
}

export default CarsiPazarStripePayoutProviderService
