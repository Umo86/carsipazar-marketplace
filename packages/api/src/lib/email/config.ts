// Settings the email subscribers read. Names only are documented in .env.template.
const env = (name: string) => (process.env[name] || "").trim()
const trim = (u: string) => u.replace(/\/+$/, "")

/** True when medusa-config registered an email provider (Resend key or dry-run folder). */
export const emailEnabled = () => !!(env("RESEND_API_KEY") || env("EMAIL_DRY_RUN_DIR"))

export const urls = () => {
  const storefront = trim(env("STOREFRONT_URL") || "http://localhost:13000")
  // The storefront's country segment (/gb/...). Same value as the storefront's NEXT_PUBLIC_DEFAULT_REGION.
  const country = env("STOREFRONT_COUNTRY") || "gb"
  return {
    storefront,
    shop: `${storefront}/${country}`,
    // MERCUR_VENDOR_URL already exists in this project: the seller panel incl. /seller.
    vendor: trim(env("MERCUR_VENDOR_URL") || env("VENDOR_URL") || "http://localhost:9000/seller"),
    admin: trim(env("ADMIN_URL") || "http://localhost:9000/dashboard"),
  }
}
