/**
 * Pure logic for the HMRC "digital platform reporting" CSV (see scripts/hmrc-platform-report.ts).
 * No database and no Stripe in here, so it can be unit-tested.
 *
 * Nothing in this file is tax advice. The columns follow the information platforms are generally asked to
 * report per seller (identity, address, tax numbers, date of birth for individuals, and per quarter the number
 * of sales, the total paid or credited to the seller and the fees/commission kept by the platform). The
 * operator must confirm the exact HMRC requirements, thresholds and filing format with an accountant.
 */

export const UNAVAILABLE = "unavailable"

export type SellerProfile = {
  id: string
  name: string
  email?: string | null
  status?: string | null
  /** Mercur "professional details" (entered by the shop). */
  corporate_name?: string | null
  registration_number?: string | null
  tax_id?: string | null
  /** Mercur seller address. */
  address?: { company?: string | null; address_1?: string | null; address_2?: string | null; city?: string | null; province?: string | null; postal_code?: string | null; country_code?: string | null } | null
  stripe_account_id?: string | null
}

/** What was read from the shop's Stripe connected account. null = not looked up (no key / no account). */
export type StripeIdentity = {
  business_type?: string | null
  legal_name?: string | null
  address?: { line1?: string | null; line2?: string | null; city?: string | null; state?: string | null; postal_code?: string | null; country?: string | null } | null
  dob?: { day?: number | null; month?: number | null; year?: number | null } | null
  error?: string | null
} | null

/** One transfer to a shop (a paid payout), already converted to amounts in major units (pounds). */
export type PaidSale = {
  seller_id: string
  order_id: string
  paid_at: Date
  /** Total before commission (what the shopper paid for this shop's order, net of refunds taken before the transfer). */
  consideration: number
  /** Commission kept by the platform on that order. */
  commission: number
  currency: string
}

export type ReversalInRange = { seller_id: string; amount: number; at: Date }

export const COLUMNS = [
  "year",
  "shop_name",
  "legal_name",
  "business_type",
  "registered_address",
  "address_country",
  "company_number",
  "vat_or_tax_id",
  "date_of_birth",
  "stripe_account_id",
  "currency",
  "number_of_sales",
  "total_consideration",
  "commission_retained",
  "q1_sales",
  "q1_consideration",
  "q1_commission",
  "q2_sales",
  "q2_consideration",
  "q2_commission",
  "q3_sales",
  "q3_consideration",
  "q3_commission",
  "q4_sales",
  "q4_consideration",
  "q4_commission",
  "refunds_taken_back_from_shop",
  "under_30_sales_and_2000_hint",
  "missing_fields",
  "notes",
] as const

export type ReportRow = Record<(typeof COLUMNS)[number], string>

const money = (n: number) => (Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2)
const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim()

const joinAddress = (parts: Array<string | null | undefined>) => parts.map(clean).filter(Boolean).join(", ")

export const quarterOf = (d: Date) => Math.floor(d.getUTCMonth() / 3) + 1

export function formatDob(dob: { day?: number | null; month?: number | null; year?: number | null } | null | undefined): string {
  if (!dob || !dob.year || !dob.month || !dob.day) return ""
  return `${String(dob.year).padStart(4, "0")}-${String(dob.month).padStart(2, "0")}-${String(dob.day).padStart(2, "0")}`
}

export function buildReportRows(input: {
  year: number
  sellers: SellerProfile[]
  sales: PaidSale[]
  reversals?: ReversalInRange[]
  /** Stripe identity by seller id. A seller that is not in the map was not looked up. */
  identities: Map<string, StripeIdentity>
  stripeKeyPresent: boolean
}): ReportRow[] {
  const { year } = input
  const inYear = (d: Date) => d.getUTCFullYear() === year
  const rows: ReportRow[] = []

  for (const seller of input.sellers) {
    const sales = input.sales.filter((s) => s.seller_id === seller.id && inYear(s.paid_at))
    const reversed = (input.reversals ?? []).filter((r) => r.seller_id === seller.id && inYear(r.at)).reduce((a, r) => a + r.amount, 0)
    const identity = input.identities.get(seller.id) ?? null
    const notes: string[] = []

    // --- identity: Stripe first (it is verified by Stripe), then what the shop typed into Mercur ---
    let legalName = clean(identity?.legal_name)
    let businessType = clean(identity?.business_type)
    let addressText = identity?.address ? joinAddress([identity.address.line1, identity.address.line2, identity.address.city, identity.address.state, identity.address.postal_code]) : ""
    let addressCountry = clean(identity?.address?.country)
    const dob = formatDob(identity?.dob)

    if (!input.stripeKeyPresent) {
      notes.push("Stripe identity unavailable: no STRIPE_SECRET_KEY on this machine")
    } else if (!seller.stripe_account_id) {
      notes.push("Shop has no Stripe account yet")
    } else if (identity?.error) {
      notes.push(`Stripe lookup failed: ${clean(identity.error).slice(0, 120)}`)
    }

    if (!legalName && seller.corporate_name) {
      legalName = clean(seller.corporate_name)
      notes.push("legal name taken from the shop profile (not verified by Stripe)")
    }
    if (!businessType && (seller.registration_number || seller.corporate_name)) {
      businessType = "company (from shop profile, not verified)"
    }
    if (!addressText && seller.address) {
      addressText = joinAddress([seller.address.address_1, seller.address.address_2, seller.address.city, seller.address.province, seller.address.postal_code])
      addressCountry = addressCountry || clean(seller.address.country_code).toUpperCase()
      if (addressText) notes.push("address taken from the shop profile (not verified by Stripe)")
    }

    const isIndividual = /^individual/i.test(businessType)
    const isCompany = /company|non_profit|government/i.test(businessType)

    const missing: string[] = []
    if (!legalName) missing.push("legal_name")
    if (!businessType) missing.push("business_type")
    if (!addressText) missing.push("registered_address")
    if (!seller.stripe_account_id) missing.push("stripe_account_id")
    if (isIndividual) {
      if (!dob) missing.push("date_of_birth")
      if (!clean(seller.tax_id)) missing.push("tax_id (UTR / National Insurance number)")
    } else if (isCompany) {
      if (!clean(seller.registration_number)) missing.push("company_number")
    } else {
      // Type not known: ask for whichever applies.
      if (!clean(seller.registration_number) && !clean(seller.tax_id)) missing.push("company_number or tax_id")
      if (!dob) missing.push("date_of_birth (if an individual)")
    }

    const total = sales.reduce((a, s) => a + s.consideration, 0)
    const commission = sales.reduce((a, s) => a + s.commission, 0)
    const row: Partial<ReportRow> = {
      year: String(year),
      shop_name: clean(seller.name),
      legal_name: legalName || UNAVAILABLE,
      business_type: businessType || UNAVAILABLE,
      registered_address: addressText || UNAVAILABLE,
      address_country: addressCountry,
      company_number: clean(seller.registration_number),
      vat_or_tax_id: clean(seller.tax_id),
      date_of_birth: isCompany ? "" : dob || (input.stripeKeyPresent && seller.stripe_account_id && !identity?.error ? "not provided by Stripe" : UNAVAILABLE),
      stripe_account_id: clean(seller.stripe_account_id),
      currency: [...new Set(sales.map((s) => s.currency.toUpperCase()))].join("/") || "GBP",
      number_of_sales: String(sales.length),
      total_consideration: money(total),
      commission_retained: money(commission),
      refunds_taken_back_from_shop: money(reversed),
      under_30_sales_and_2000_hint:
        sales.length < 30 && total < 2000 ? "yes: fewer than 30 sales and under 2,000 (GBP, approximating the EUR threshold). Ask your accountant whether this shop is excluded" : "no",
      missing_fields: missing.join("; "),
      notes: notes.join("; "),
    }
    for (const q of [1, 2, 3, 4]) {
      const inQ = sales.filter((s) => quarterOf(s.paid_at) === q)
      ;(row as any)[`q${q}_sales`] = String(inQ.length)
      ;(row as any)[`q${q}_consideration`] = money(inQ.reduce((a, s) => a + s.consideration, 0))
      ;(row as any)[`q${q}_commission`] = money(inQ.reduce((a, s) => a + s.commission, 0))
    }
    rows.push(row as ReportRow)
  }
  return rows
}

/** A cell that a spreadsheet would run as a formula (shop names are typed by shops) is made harmless. */
export function csvCell(value: unknown): string {
  let s = String(value ?? "")
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(rows: ReportRow[]): string {
  const lines = [COLUMNS.join(",")]
  for (const row of rows) lines.push(COLUMNS.map((c) => csvCell(row[c])).join(","))
  return lines.join("\r\n") + "\r\n"
}
