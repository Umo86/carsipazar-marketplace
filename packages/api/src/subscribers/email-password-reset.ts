import crypto from "crypto"
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { urls } from "../lib/email/config"
import { langOf } from "../lib/email/format"
import { safely, sendEmail } from "../lib/email/send"
import { passwordReset } from "../lib/email/templates"

type Payload = { entity_id: string; actor_type: string; token: string; metadata?: Record<string, unknown> }

// auth.password_reset: customer (storefront), member (seller panel), user (admin panel).
// The token only goes into the email body; it is not stored in the notification's data or logged.
export default async function passwordResetEmail({ event, container }: SubscriberArgs<Payload>) {
  await safely(container, "password reset", async () => {
    const { entity_id: email, actor_type, token } = event.data
    if (!email || !token) return
    const u = urls()
    const q = `token=${encodeURIComponent(token)}`
    let audience: "customer" | "seller" | "admin"
    let url: string
    // Language: the request's metadata.lang first; for shoppers, otherwise the language stored on the customer.
    let lang = langOf(event.data.metadata?.lang)
    if (actor_type === "customer") {
      audience = "customer"
      if (!event.data.metadata?.lang) {
        try {
          const customers = await container.resolve(Modules.CUSTOMER).listCustomers({ email, has_account: true }, { take: 1 })
          lang = langOf(customers?.[0]?.metadata?.lang)
        } catch {
          /* default language */
        }
      }
      url = `${u.shopFor(lang)}/reset-password?${q}`
    } else if (actor_type === "member" || actor_type === "seller") {
      audience = "seller"
      url = `${u.vendor}/reset-password?${q}`
    } else if (actor_type === "user") {
      audience = "admin"
      url = `${u.admin}/reset-password?${q}`
    } else {
      container.resolve(ContainerRegistrationKeys.LOGGER).warn(`[email] password reset for unknown actor type "${actor_type}" skipped`)
      return
    }
    const tokenId = crypto.createHash("sha256").update(token).digest("hex").slice(0, 32)
    await sendEmail(container, {
      to: email,
      template: `password-reset-${audience}`,
      content: passwordReset({ lang, audience, url }),
      idempotencyKey: `password-reset:${tokenId}`,
      data: { actor_type, lang },
      retryable: false, // the content holds a one-time link: it is never stored for a retry
      resourceType: "auth",
    })
  })
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
  context: { subscriberId: "carsipazar-email-password-reset" },
}
