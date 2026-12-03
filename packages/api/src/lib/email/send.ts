import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { emailEnabled } from "./config"
import type { EmailContent } from "./templates"

type Container = { resolve: (key: string) => any }

/** One line, at most 200 characters: a subject can never carry a line break into a mail header. */
export const cleanSubject = (s: unknown) =>
  String(s ?? "")
    .replace(/[\r\n\u0085\u2028\u2029]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 200)

export const MAX_RETRIES = 3

/**
 * Sends one email through the notification module's "email" channel.
 * - Skips silently when no email provider is configured.
 * - One row per idempotency key. If a row for the key already exists the email is NOT sent again, whatever its
 *   status: a "success" row means it went out; a "failure" row belongs to the retry job (jobs/email-retry.ts),
 *   which sends it under a NEW key and marks the old row as superseded. (Medusa's notification module would
 *   happily re-send a failed key, but it then updates a row that does not exist, so the old row would stay
 *   "failure" and be sent again on every later attempt. That path is never used here.)
 * - Never throws: an email problem must not break an order, fulfilment or login flow.
 * - Logs the template name and the error only, never the body or a token.
 * - Unless retryable is false, the rendered email is kept in the row's data so a failed send can be retried.
 *   Emails that hold a one-time link (password reset, invitation) are never stored: the person asks again.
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
    retryable?: boolean
  }
): Promise<boolean> {
  if (!emailEnabled()) return false
  const to = (p.to || "").trim()
  if (!to || !to.includes("@")) return false
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const notifications = container.resolve(Modules.NOTIFICATION)
    const [existing] = await notifications.listNotifications({ idempotency_key: p.idempotencyKey }, { take: 1 })
    if (existing) {
      if (existing.status !== "success") {
        logger.info(`[email] "${p.template}" (${p.idempotencyKey}) already has a ${existing.status} record; not sent again here`)
      }
      return existing.status === "success"
    }
    const content = { ...p.content, subject: cleanSubject(p.content.subject) }
    await notifications.createNotifications({
      to,
      channel: "email",
      template: p.template,
      content,
      idempotency_key: p.idempotencyKey,
      trigger_type: "event",
      resource_id: p.resourceId,
      resource_type: p.resourceType,
      data: {
        ...(p.data ?? {}),
        attempt: 0,
        root_key: p.idempotencyKey,
        ...(p.retryable === false ? {} : { content }),
      },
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

/**
 * Retries email notifications that failed (or got stuck as pending for 10+ minutes) in the last 24 hours, at most MAX_RETRIES times each, never twice.
 * For a failed row R (key K, attempt n < 3, no "superseded_by" in its data):
 *   1. R.data.superseded_by = "<root>~r<n+1>"   (R is now closed: no later run touches it)
 *   2. create a new notification with that key and the stored content; the module records its own status.
 * A new key per attempt means the module never re-processes an old row, so a row's status always tells the truth.
 * If step 2 fails before any row exists (database error), step 1 is undone so the next run tries again.
 * The key is unique in the database, so two runs at once cannot both send.
 */
export async function retryFailedEmails(container: Container, now = new Date()): Promise<{ tried: number; sent: number; failed: number }> {
  const out = { tried: 0, sent: 0, failed: 0 }
  if (!emailEnabled()) return out
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const notifications = container.resolve(Modules.NOTIFICATION)
  const since = new Date(now.getTime() - 24 * 3600 * 1000)
  // "failure" rows, plus "pending" rows older than 10 minutes: the API was stopped between recording the email and
  // finishing the send (a restart or crash). Whether such an email left is unknown; it is retried once as a new row.
  const stale = new Date(now.getTime() - 10 * 60 * 1000)
  const failed: any[] = await notifications.listNotifications({ channel: "email", status: "failure", created_at: { $gte: since } }, { take: 200, order: { created_at: "ASC" } })
  const stuck: any[] = await notifications.listNotifications({ channel: "email", status: "pending", created_at: { $gte: since, $lte: stale } }, { take: 200, order: { created_at: "ASC" } })
  const rows = [...failed, ...stuck]
  for (const row of rows) {
    const d = (row.data ?? {}) as Record<string, any>
    const attempt = Number(d.attempt ?? 0)
    if (!d.content?.subject || d.superseded_by || attempt >= MAX_RETRIES || !row.idempotency_key) continue
    const rootKey = String(d.root_key || row.idempotency_key)
    const rootAt = d.root_created_at ? new Date(d.root_created_at) : new Date(row.created_at)
    if (rootAt < since) continue
    const newKey = `${rootKey}~r${attempt + 1}`
    out.tried++
    await notifications.updateNotifications({ id: row.id, ...(row.status === "pending" ? { status: "failure" } : {}), data: { ...d, superseded_by: newKey } })
    try {
      const created = await notifications.createNotifications({
        to: row.to,
        channel: "email",
        template: row.template,
        content: d.content,
        idempotency_key: newKey,
        trigger_type: row.trigger_type ?? "event",
        resource_id: row.resource_id ?? undefined,
        resource_type: row.resource_type ?? undefined,
        data: { ...d, superseded_by: undefined, attempt: attempt + 1, root_key: rootKey, root_created_at: rootAt.toISOString(), retry_of: row.id },
      })
      out.sent++
      void created
    } catch (e: any) {
      const [made] = await notifications.listNotifications({ idempotency_key: newKey }, { take: 1 })
      if (made) {
        out.failed++ // the new row exists and says "failure"; the next run may try once more
      } else {
        const { superseded_by: _drop, ...rest } = d
        await notifications.updateNotifications({ id: row.id, data: rest }) // (a stale pending row stays marked failure; the next run picks it up)
      }
      logger.warn(`[email] retry ${attempt + 1} of "${row.template}" (${rootKey}) failed: ${String(e?.message || e).split("\n")[0].slice(0, 200)}`)
    }
  }
  if (out.tried) logger.info(`[email] retry run: ${out.tried} tried, ${out.sent} sent, ${out.failed} failed again`)
  return out
}
