/**
 * A tiny recording stand-in for the Stripe SDK, used by the unit tests. It records every call (name + params +
 * options) in `calls`, in order, and answers with canned objects. No network, no keys.
 */
export type Call = { name: string; params: any[] }

export function makeFakeStripe(overrides: { account?: any; transfer?: any; paymentIntent?: any; existingTransfers?: any[] } = {}) {
  const calls: Call[] = []
  const rec = (name: string, result: (...args: any[]) => any) => async (...args: any[]) => {
    calls.push({ name, params: args })
    return result(...args)
  }
  const account = overrides.account ?? { id: "acct_shop1", capabilities: { transfers: "active" } }
  const paymentIntent = overrides.paymentIntent ?? { id: "pi_1", status: "succeeded", amount: 10000, currency: "gbp", latest_charge: "ch_1" }
  const stripe = {
    calls,
    accounts: {
      create: rec("accounts.create", (p) => ({ id: "acct_new", ...p, capabilities: { transfers: "inactive" }, details_submitted: false, requirements: {} })),
      retrieve: rec("accounts.retrieve", () => account),
      update: rec("accounts.update", (id, p) => ({ id, ...p })),
    },
    accountLinks: { create: rec("accountLinks.create", (p) => ({ url: "https://connect.stripe.test/onboard", expires_at: 1900000000, ...p })) },
    paymentIntents: {
      create: rec("paymentIntents.create", (p) => ({ ...paymentIntent, ...p, id: "pi_1", status: "requires_payment_method" })),
      retrieve: rec("paymentIntents.retrieve", () => paymentIntent),
      update: rec("paymentIntents.update", () => paymentIntent),
    },
    charges: {
      // same currency as the order: no conversion.
      retrieve: rec("charges.retrieve", () => ({ id: "ch_1", amount: 10000, amount_captured: 10000, balance_transaction: { currency: "gbp", amount: 10000 } })),
    },
    transfers: {
      create: rec("transfers.create", (p) => overrides.transfer ?? { id: "tr_1", amount: p.amount, currency: p.currency, destination: p.destination, amount_reversed: 0, ...p }),
      retrieve: rec("transfers.retrieve", () => ({ id: "tr_1", amount: 9000, amount_reversed: 0, currency: "gbp", destination: "acct_shop1", metadata: {} })),
      createReversal: rec("transfers.createReversal", (id, p) => ({ id: "trr_1", transfer: id, ...p })),
      // Stripe's list() is auto-paginating with `for await`. Newest first, like Stripe.
      list: (params: any) => {
        calls.push({ name: "transfers.list", params: [params] })
        const rows = (overrides.existingTransfers ?? []).filter((t) => !params?.destination || t.destination === params.destination)
        return {
          async *[Symbol.asyncIterator]() {
            for (const row of rows) yield row
          },
        }
      },
      listReversals: (id: string) => {
        calls.push({ name: "transfers.listReversals", params: [id] })
        return { async *[Symbol.asyncIterator]() {} }
      },
    },
    refunds: { create: rec("refunds.create", (p) => ({ id: "re_1", ...p })) },
  }
  return stripe
}

export const names = (stripe: { calls: Call[] }) => stripe.calls.map((c) => c.name)
export const callsOf = (stripe: { calls: Call[] }, name: string) => stripe.calls.filter((c) => c.name === name)
