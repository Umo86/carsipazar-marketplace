import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { emailEnabled } from "./config"
import type { EmailContent } from "./templates"

type Container = { resolve: (key: string) => any }

/**
 * Sends one email through the notification module's "email" channel.
 * - Skips silently when no email provider is configured.
 * - The idempotency key makes a retried event a no-op once the email went out.
 * - Never throws: an email problem must not break an order, fulfilment or login flow.
 * - Logs the template name and the error only, never the body or a token.
 */
export async function sendEmail(
  container: Container,
  p: {
    to?: string | null
    template: string
    content: EmailContent
    idempotencyKey: string
    data?: Record<string, unknown>
    resourceId?: string
    resourceType?: string
  }
): Promise<boolean> {
  if (!emailEnabled()) return false
  const to = (p.to || "").trim()
  if (!to || !to.includes("@")) return false
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const notifications = container.resolve(Modules.NOTIFICATION)
    await notifications.createNotifications({
      to,
      channel: "email",
      template: p.template,
      content: p.content,
      data: p.data ?? {},
      idempotency_key: p.idempotencyKey,
      trigger_type: "event",
      resource_id: p.resourceId,
      resource_type: p.resourceType,
    })
    return true
  } catch (e: any) {
    const msg = String(e?.message || e).split("\n").slice(0, 2).join(" ").slice(0, 300)
    logger.warn(`[email] "${p.template}" (${p.idempotencyKey}) was not sent: ${msg}`)
    return false
  }
}

/** Runs a subscriber body and swallows any error after logging it (template name only). */
export async function safely(container: Container, label: string, fn: () => Promise<void>) {
  if (!emailEnabled()) return
  try {
    await fn()
  } catch (e: any) {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    logger.warn(`[email] ${label} skipped: ${String(e?.message || e).slice(0, 300)}`)
  }
}
