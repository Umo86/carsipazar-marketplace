// Settings the email subscribers read. Names only are documented in .env.template.
const env = (name: string) => (process.env[name] || "").trim()
const trim = (u: string) => u.replace(/\/+$/, "")

/**
 * True when medusa-config actually registered the email provider. medusa-config sets CARSIPAZAR_EMAIL_ACTIVE=1
 * only when it did (a Resend key with good public addresses, or a dry-run folder); a key with localhost links
 * leaves the provider out, and then every email subscriber skips.
 */
export const emailEnabled = () => process.env.CARSIPAZAR_EMAIL_ACTIVE === "1"

export const urls = () => {
  const storefront = trim(env("STOREFRONT_URL") || "http://localhost:13000")
  // The storefront's country segment (/gb/...). Same value as the storefront's NEXT_PUBLIC_DEFAULT_REGION.
  const country = env("STOREFRONT_COUNTRY") || "gb"
  return {
    storefront,
    shop: `${storefront}/${country}`,
    /** Shopper links in the email's language: English -> /<STOREFRONT_COUNTRY> (default gb), Turkish -> /tr. */
    shopFor: (lang: "en" | "tr") => (lang === "tr" ? `${storefront}/tr` : `${storefront}/${country}`),
    // MERCUR_VENDOR_URL already exists in this project: the seller panel incl. /seller.
    vendor: trim(env("MERCUR_VENDOR_URL") || env("VENDOR_URL") || "http://localhost:9000/seller"),
    admin: trim(env("ADMIN_URL") || "http://localhost:9000/dashboard"),
  }
}
