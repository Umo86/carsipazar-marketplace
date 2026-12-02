"use client"

import { useEffect, useState } from "react"

import { HttpTypes } from "@medusajs/types"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { Field } from "@/components/flow/Field"
import { saveCheckoutAddress } from "@/lib/data/cart"
import { normalisePostcode, validPhone } from "@/lib/flow"

const empty = {
  first_name: "",
  last_name: "",
  company: "",
  address_1: "",
  city: "",
  province: "",
  postal_code: "",
  phone: "",
}

export const CartAddressSection = ({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) => {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const locale = pathname.split("/")[1]

  const a = cart?.shipping_address
  const isAddress = Boolean(a?.first_name && a?.last_name && a?.address_1 && a?.city && a?.postal_code && a?.country_code)
  const step = searchParams.get("step")
  const isOpen = step === "address" || !isAddress

  const [values, setValues] = useState<Record<string, string>>({
    ...empty,
    first_name: a?.first_name || customer?.first_name || "",
    last_name: a?.last_name || customer?.last_name || "",
    company: a?.company || "",
    address_1: a?.address_1 || "",
    city: a?.city || "",
    province: a?.province || "",
    postal_code: a?.postal_code || "",
    phone: a?.phone || customer?.phone || "",
  })
  const [email, setEmail] = useState(customer?.email || cart?.email || "")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!isAddress && step !== "address") router.replace(pathname + "?step=address")
  }, [isAddress, step, pathname, router])

  const set = (k: string, v: string) => setValues(prev => ({ ...prev, [k]: v }))

  const saved = (customer?.addresses ?? []).filter(x => !x.country_code || x.country_code === locale)

  const useSaved = (id: string) => {
    const s = saved.find(x => x.id === id)
    if (!s) return
    setValues(prev => ({
      ...prev,
      first_name: s.first_name || "",
      last_name: s.last_name || "",
      company: s.company || "",
      address_1: s.address_1 || "",
      city: s.city || "",
      province: s.province || "",
      postal_code: s.postal_code || "",
      phone: s.phone || customer?.phone || prev.phone,
    }))
    setErrors({})
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!values.first_name.trim()) e.first_name = "Enter your first name"
    if (!values.last_name.trim()) e.last_name = "Enter your last name"
    if (!values.address_1.trim()) e.address_1 = "Enter your address"
    if (!values.city.trim()) e.city = "Enter your town or city"
    if (!normalisePostcode(values.postal_code)) e.postal_code = "Enter a valid UK postcode, for example SW1A 1AA"
    if (!values.phone.trim()) e.phone = "Enter a phone number"
    else if (!validPhone(values.phone)) e.phone = "Enter a phone number with 10 to 15 digits, for example 07700 900123"
    if (!customer) {
      if (!email.trim()) e.email = "Enter your email"
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = "Enter a valid email address"
    }
    return e
  }

  const submit = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    setMessage(null)
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) return
    setSaving(true)
    const fd = new FormData()
    Object.entries(values).forEach(([k, v]) => fd.append(`shipping_address.${k}`, v))
    fd.append("shipping_address.country_code", locale || "gb")
    fd.append("email", email)
    const res = await saveCheckoutAddress(fd)
    setSaving(false)
    if (!res.ok) {
      const mapped: Record<string, string> = {}
      Object.entries(res.errors ?? {}).forEach(([k, v]) => (mapped[k.replace("shipping_address.", "")] = v))
      setErrors(mapped)
      setMessage(res.message || null)
      return
    }
    router.replace(`${pathname}?step=delivery`)
    router.refresh()
  }

  const err = (k: string) => errors[k]

  return (
    <section className="step first:border-t-0 first:pt-0" aria-labelledby="step-address" data-testid="checkout-step-address">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="step-address" className="step-title">
          1. Delivery address
        </h2>
        {!isOpen && isAddress ? (
          <button type="button" className="btn-link" onClick={() => router.replace(pathname + "?step=address")} data-testid="checkout-address-edit-button">
            Edit
          </button>
        ) : null}
      </div>

      {isOpen ? (
        <form onSubmit={submit} noValidate className="mt-5 space-y-5">
          <p className="text-soft">Fields marked * are required.</p>
          {saved.length > 0 ? (
            <div className="field">
              <label htmlFor="saved-address" className="field-label">
                Use a saved address
              </label>
              <select id="saved-address" className="field-input" defaultValue="" onChange={e => useSaved(e.target.value)}>
                <option value="">Choose one</option>
                {saved.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.address_name || s.address_1}, {s.postal_code}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="First name" required autoComplete="given-name" name="first_name" value={values.first_name} onChange={e => set("first_name", e.target.value)} error={err("first_name")} data-testid="shipping-first-name-input" />
            <Field label="Last name" required autoComplete="family-name" name="last_name" value={values.last_name} onChange={e => set("last_name", e.target.value)} error={err("last_name")} data-testid="shipping-last-name-input" />
          </div>
          <Field label="Company (optional)" autoComplete="organization" name="company" value={values.company} onChange={e => set("company", e.target.value)} data-testid="shipping-company-input" />
          <Field label="Address" required autoComplete="address-line1" name="address_1" value={values.address_1} onChange={e => set("address_1", e.target.value)} error={err("address_1")} data-testid="shipping-address-input" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Town or city" required autoComplete="address-level2" name="city" value={values.city} onChange={e => set("city", e.target.value)} error={err("city")} data-testid="shipping-city-input" />
            <Field label="County (optional)" autoComplete="address-level1" name="province" value={values.province} onChange={e => set("province", e.target.value)} data-testid="shipping-province-input" />
            <Field label="Postcode" required autoComplete="postal-code" name="postal_code" value={values.postal_code} onChange={e => set("postal_code", e.target.value)} onBlur={() => { const n = normalisePostcode(values.postal_code); if (n) set("postal_code", n) }} error={err("postal_code")} data-testid="shipping-postal-code-input" />
            <div className="field">
              <label htmlFor="country" className="field-label">
                Country
              </label>
              <select id="country" className="field-input" value={locale} disabled data-testid="shipping-country-select">
                {(cart?.region?.countries ?? []).map(c => (
                  <option key={c.iso_2} value={c.iso_2}>
                    {c.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Email"
              type="email"
              required
              autoComplete="email"
              name="email"
              value={email}
              readOnly={!!customer}
              onChange={e => setEmail(e.target.value)}
              error={err("email")}
              hint={customer ? "Your orders are saved to your account email." : undefined}
              data-testid="shipping-email-input"
            />
            <Field label="Phone" type="tel" required autoComplete="tel" name="phone" value={values.phone} onChange={e => set("phone", e.target.value)} error={err("phone")} data-testid="shipping-phone-input" />
          </div>
          <div role="alert">{message ? <p className="alert-line alert-error" data-testid="address-error-message">{message}</p> : null}</div>
          <button type="submit" className="btn btn-primary" disabled={saving} data-testid="submit-address-button">
            {saving ? "Saving" : "Continue to delivery"}
          </button>
        </form>
      ) : (
        <div className="mt-3 text-soft" data-testid="checkout-address-summary">
          <p className="text-ink">
            {a?.first_name} {a?.last_name}
          </p>
          <p>
            {a?.address_1}, {a?.city}, {a?.postal_code}
          </p>
          <p>
            {cart?.email}, {a?.phone}
          </p>
        </div>
      )}
    </section>
  )
}
