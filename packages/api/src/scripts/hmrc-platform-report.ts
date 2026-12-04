import fs from "fs"
import path from "path"
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { commissionLineFilters, commissionTotalsOf, grossTotalOf } from "@mercurjs/core/workflows/payout/utils/payout-amounts"
import {
  buildReportRows,
  toCsv,
  type PaidSale,
  type ReversalInRange,
  type SellerProfile,
  type StripeIdentity,
} from "../lib/hmrc-report"

/**
 * HMRC "reporting rules for digital platforms": one CSV line per shop for one calendar year.
 * Run by the operator, on the server, from packages/api:
 *
 *   YEAR=2027 bunx medusa exec ./src/scripts/hmrc-platform-report.ts
 *   YEAR=2027 OUT=/root/hmrc-2027.csv bunx medusa exec ./src/scripts/hmrc-platform-report.ts
 *
 * It only READS (Mercur's database and, when STRIPE_SECRET_KEY is in packages/api/.env, the shops' Stripe accounts).
 * It never changes anything and never sends anything anywhere.
 *
 * Per shop it writes: shop name, legal name, business type, address, company number, VAT / tax id, date of birth
 * (individuals), Stripe account id, number of sales, total consideration (what the shoppers paid for that shop's
 * orders, before commission), commission kept, the same per quarter, and a "missing_fields" column.
 *
 * What counts as a sale: an order whose money was TRANSFERRED to the shop (a "paid" payout), dated by the transfer.
 * Consideration = the shop's payout + the commission kept on that order, i.e. the order total net of refunds
 * that were taken before the transfer. Refunds taken back from the shop after the transfer are shown separately.
 *
 * Without STRIPE_SECRET_KEY the sales columns are still produced and the identity columns say "unavailable".
 * The file holds personal data (names, addresses, dates of birth): it is written readable by its owner only; keep
 * it off git, email and chat. Ask your accountant to confirm what HMRC needs (see deploy/STRIPE-SETUP.md).
 */

const PAGE = 200
const num = (v: any): number => Number(v?.value ?? v?.numeric ?? v ?? 0) || 0

async function readAll(query: any, args: { entity: string; fields: string[]; filters?: any }) {
  const out: any[] = []
  for (let skip = 0; ; skip += PAGE) {
    const { data } = await query.graph({ ...args, pagination: { take: PAGE, skip, order: { id: "ASC" } } })
    out.push(...data)
    if (data.length < PAGE) break
  }
  return out
}

/** A Stripe client without importing the package directly (it is installed with the connector plugin). */
function stripeClient(): any | null {
  const key = (process.env.STRIPE_SECRET_KEY || "").trim()
  if (!key) return null
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Stripe = require(require.resolve("stripe", { paths: [require.resolve("@mercurjs/stripe-connector-plugin/package.json")] }))
  // STRIPE_API_BASE_URL is only for local tests against a fake Stripe (for example http://127.0.0.1:12111).
  const base = (process.env.STRIPE_API_BASE_URL || "").trim()
  const extra: Record<string, unknown> = {}
  if (base) {
    const u = new URL(base)
    extra.host = u.hostname
    extra.port = u.port
    extra.protocol = u.protocol.replace(":", "")
  }
  return new Stripe(key, { maxNetworkRetries: 1, timeout: 20000, appInfo: { name: "CarsiPazar HMRC report" }, ...extra })
}

async function readStripeIdentity(stripe: any, accountId: string): Promise<StripeIdentity> {
  try {
    const a = await stripe.accounts.retrieve(accountId)
    const individual = a.individual ?? null
    const company = a.company ?? null
    const legalName =
      a.business_type === "individual"
        ? [individual?.first_name, individual?.last_name].filter(Boolean).join(" ")
        : company?.name || a.business_profile?.name || ""
    return {
      business_type: a.business_type ?? null,
      legal_name: legalName || null,
      address: (a.business_type === "individual" ? individual?.address : company?.address) ?? null,
      dob: individual?.dob ?? null,
    }
  } catch (e: any) {
    return { error: String(e?.type || e?.name || "error") + (e?.statusCode ? ` ${e.statusCode}` : "") }
  }
}

export default async function hmrcPlatformReport({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const year = Number(process.env.YEAR)
  if (!Number.isInteger(year) || year < 2024 || year > new Date().getUTCFullYear() + 1) {
    logger.error("Set YEAR to the calendar year to report, for example: YEAR=2027 bunx medusa exec ./src/scripts/hmrc-platform-report.ts")
    process.exitCode = 1
    return
  }
  const from = new Date(Date.UTC(year, 0, 1))
  const to = new Date(Date.UTC(year + 1, 0, 1))
  const inRange = (d: Date) => d >= from && d < to

  // ---- shops ----
  const sellerRows = await readAll(query, {
    entity: "seller",
    fields: [
      "id",
      "name",
      "email",
      "status",
      "professional_details.corporate_name",
      "professional_details.registration_number",
      "professional_details.tax_id",
      "address.address_1",
      "address.address_2",
      "address.city",
      "address.province",
      "address.postal_code",
      "address.country_code",
      "payout_account.external_id",
    ],
  })
  const sellers: SellerProfile[] = sellerRows.map((s) => ({
    id: s.id,
    name: s.name,
    email: s.email,
    status: s.status,
    corporate_name: s.professional_details?.corporate_name ?? null,
    registration_number: s.professional_details?.registration_number ?? null,
    tax_id: s.professional_details?.tax_id ?? null,
    address: s.address ?? null,
    stripe_account_id: s.payout_account?.external_id ?? null,
  }))

  // ---- sales: payouts that were paid (transferred) to a shop ----
  const payouts = (
    await readAll(query, {
      entity: "payout",
      fields: ["id", "order_id", "amount", "currency_code", "status", "created_at", "updated_at", "data"],
      filters: { status: "paid", created_at: { $lt: to } },
    })
  )
    .map((p) => {
      // Stripe's transfer time (unix seconds) when the connector saved it, otherwise the last update of the payout.
      const created = Number(p.data?.provider?.created)
      return { ...p, paid_at: Number.isFinite(created) && created > 0 ? new Date(created * 1000) : new Date(p.updated_at) }
    })
    .filter((p) => p.order_id && inRange(p.paid_at))

  const orderIds = [...new Set(payouts.map((p) => p.order_id as string))]
  const orders: any[] = []
  for (let i = 0; i < orderIds.length; i += 100) {
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "total",
        "currency_code",
        "credit_lines.amount",
        "credit_lines.reference",
        "items.id",
        "shipping_methods.id",
        "seller.id",
        "payment_collections.payments.refunds.id",
        "payment_collections.payments.refunds.amount",
        "payment_collections.payments.refunds.raw_amount",
      ],
      filters: { id: orderIds.slice(i, i + 100) },
    })
    orders.push(...data)
  }
  const commissionFilters = commissionLineFilters(orders as any)
  const lines = commissionFilters.$or.length
    ? (await query.graph({ entity: "commission_line", fields: ["amount", "item_id", "shipping_method_id"], filters: commissionFilters })).data
    : []
  const commissionByOrder = commissionTotalsOf(orders as any, lines as any)
  const orderById = new Map(orders.map((o) => [o.id, o]))

  const sales: PaidSale[] = []
  for (const p of payouts) {
    const order = orderById.get(p.order_id)
    const sellerId = order?.seller?.id
    if (!order || !sellerId) continue
    const refunds = (order.payment_collections ?? []).flatMap((c: any) => c.payments ?? []).flatMap((x: any) => x.refunds ?? [])
    const absorbedIds = new Set<string>(p.data?.absorbed_refund_ids ?? [])
    const absorbed = refunds.filter((r: any) => absorbedIds.has(r.id)).reduce((a: number, r: any) => a + num(r.raw_amount ?? r.amount), 0)
    const gross = num(grossTotalOf(order))
    const net = gross - absorbed
    const commissionFull = num(commissionByOrder.get(order.id))
    // Same rule as the payout itself: commission is scaled down when part of the order was refunded before the transfer.
    const commission = absorbed > 0 && gross > 0 ? (commissionFull * net) / gross : commissionFull
    sales.push({
      seller_id: sellerId,
      order_id: order.id,
      paid_at: p.paid_at,
      consideration: num(p.amount) + commission,
      commission,
      currency: String(p.currency_code || order.currency_code || "gbp"),
    })
  }

  // ---- refunds taken back from shops after a transfer ----
  const reversalRows = await readAll(query, {
    entity: "payout_reversal",
    fields: ["id", "amount", "status", "created_at", "updated_at", "payout.order_id"],
    filters: { status: "paid", created_at: { $lt: to } },
  })
  const reversals: ReversalInRange[] = []
  for (const r of reversalRows) {
    const at = new Date(r.updated_at)
    if (!inRange(at)) continue
    let order = orderById.get(r.payout?.order_id)
    if (!order && r.payout?.order_id) {
      const { data } = await query.graph({ entity: "order", fields: ["id", "seller.id"], filters: { id: r.payout.order_id } })
      order = data[0]
    }
    if (order?.seller?.id) reversals.push({ seller_id: order.seller.id, amount: num(r.amount), at })
  }

  // ---- identity from Stripe (optional) ----
  const stripe = stripeClient()
  const identities = new Map<string, StripeIdentity>()
  if (stripe) {
    for (const s of sellers) {
      if (s.stripe_account_id) identities.set(s.id, await readStripeIdentity(stripe, s.stripe_account_id))
    }
  } else {
    logger.warn("STRIPE_SECRET_KEY is not set here: identity columns will say 'unavailable'. Only the sales columns are filled in.")
  }

  const rows = buildReportRows({ year, sellers, sales, reversals, identities, stripeKeyPresent: !!stripe })
  const out = path.resolve(process.env.OUT || `./hmrc-platform-report-${year}.csv`)
  fs.writeFileSync(out, toCsv(rows), { encoding: "utf8", mode: 0o600 })
  // `mode` only applies when the file is created: an older report at the same path keeps its old permissions.
  fs.chmodSync(out, 0o600)
  const withGaps = rows.filter((r) => r.missing_fields).length
  logger.info(
    `HMRC report ${year}: ${rows.length} shop(s), ${sales.length} sale(s), ${withGaps} shop(s) with missing details. Written to ${out} (readable by its owner only; it contains personal data).`
  )
}
