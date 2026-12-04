import { COLUMNS, UNAVAILABLE, buildReportRows, csvCell, toCsv } from "../hmrc-report"

const sale = (n: number, month: number, amount: number, commission: number) => ({
  seller_id: "sel_1",
  order_id: `order_${n}`,
  paid_at: new Date(Date.UTC(2026, month - 1, 10)),
  consideration: amount,
  commission,
  currency: "gbp",
})
const seller = { id: "sel_1", name: "Anatolia Home", corporate_name: "Anatolia Home Ltd", registration_number: "12345678", tax_id: "GB123", stripe_account_id: "acct_1" }

describe("HMRC platform report", () => {
  it("counts sales, consideration and commission for the year, split by quarter", () => {
    const rows = buildReportRows({ year: 2026, sellers: [seller], sales: [sale(1, 1, 100, 10), sale(2, 5, 50, 5), sale(3, 5, 25, 2.5), { ...sale(4, 1, 999, 99), paid_at: new Date(Date.UTC(2025, 11, 31)) }], identities: new Map(), stripeKeyPresent: false })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ number_of_sales: "3", total_consideration: "175.00", commission_retained: "17.50", q1_sales: "1", q2_sales: "2", q2_consideration: "75.00", q3_sales: "0", stripe_account_id: "acct_1" })
  })
  it("without Stripe keys: sales columns still filled, identity marked unavailable", () => {
    const [row] = buildReportRows({ year: 2026, sellers: [{ id: "sel_1", name: "Shop", stripe_account_id: "acct_1" }], sales: [sale(1, 2, 10, 1)], identities: new Map(), stripeKeyPresent: false })
    expect(row.number_of_sales).toBe("1")
    expect(row.legal_name).toBe(UNAVAILABLE)
    expect(row.date_of_birth).toBe(UNAVAILABLE)
    expect(row.missing_fields).toContain("legal_name")
    expect(row.notes).toContain("no STRIPE_SECRET_KEY")
  })
  it("uses Stripe identity when available and lists what is still missing for an individual", () => {
    const identities = new Map([["sel_1", { business_type: "individual", legal_name: "Ayse Demir", address: { line1: "1 High St", city: "Leeds", postal_code: "LS1 1AA", country: "GB" }, dob: { day: 3, month: 4, year: 1985 } }]])
    const [row] = buildReportRows({ year: 2026, sellers: [{ id: "sel_1", name: "Shop", stripe_account_id: "acct_1" }], sales: [], identities, stripeKeyPresent: true })
    expect(row).toMatchObject({ legal_name: "Ayse Demir", business_type: "individual", date_of_birth: "1985-04-03", registered_address: "1 High St, Leeds, LS1 1AA" })
    expect(row.missing_fields).toContain("tax_id")
    expect(row.missing_fields).not.toContain("date_of_birth")
  })
  it("CSV: header matches COLUMNS, quotes commas, defuses spreadsheet formulas, keeps negative numbers", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell("a,b")).toBe('"a,b"')
    expect(csvCell("-12.50")).toBe("-12.50")
    const csv = toCsv(buildReportRows({ year: 2026, sellers: [{ id: "sel_1", name: "=cmd" }], sales: [], identities: new Map(), stripeKeyPresent: false }))
    const [header, line] = csv.split("\r\n")
    expect(header.split(",")).toEqual([...COLUMNS])
    expect(line).toContain("'=cmd")
  })
})
