import fs from "fs/promises"
import path from "path"
import crypto from "crypto"
import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import type { Logger, ProviderSendNotificationDTO, ProviderSendNotificationResultsDTO } from "@medusajs/framework/types"

/**
 * Options for the CarsiPazar email provider (channel "email").
 * - apiKey set: every email goes through Resend.
 * - apiKey empty and dryRunDir set: every email is written to dryRunDir as <stamp>-<template>.html,
 *   .txt and .json (envelope). Nothing leaves the machine. For local testing only.
 * The provider is only registered in medusa-config.ts when one of the two is set.
 */

/** Emails that go to shops: replies should reach seller support. */
const SELLER_TEMPLATES = new Set(["seller-new-order", "order-canceled-shop", "seller-approved", "member-invite", "password-reset-seller"])

export type EmailProviderOptions = {
  apiKey?: string
  from?: string
  replyTo?: string
  /** Reply address for emails to shops (new order, shop cancellation, approval, team invite, seller password reset). */
  sellerReplyTo?: string
  dryRunDir?: string
}

type InjectedDependencies = { logger: Logger }

export class CarsiPazarEmailProviderService extends AbstractNotificationProviderService {
  static identifier = "carsipazar-email"

  protected logger_: Logger
  protected options_: EmailProviderOptions
  protected resend_: any = null

  static validateOptions(options: Record<string, unknown>) {
    if (!options.apiKey && !options.dryRunDir) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Email provider needs RESEND_API_KEY or EMAIL_DRY_RUN_DIR")
    }
    if (options.apiKey && !options.from) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Email provider: EMAIL_FROM is required when RESEND_API_KEY is set")
    }
  }

  constructor({ logger }: InjectedDependencies, options: EmailProviderOptions) {
    super()
    this.logger_ = logger
    this.options_ = options
  }

  protected client() {
    if (!this.resend_) {
      // Loaded lazily so the SDK is only required when a key is configured.
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { Resend } = require("resend")
      this.resend_ = new Resend(this.options_.apiKey)
    }
    return this.resend_
  }

  async send(notification: ProviderSendNotificationDTO): Promise<ProviderSendNotificationResultsDTO> {
    // One line, at most 200 characters (also enforced when the email is built; this is the last line of defence).
    const subject = String(notification.content?.subject ?? "").replace(/[\r\n\u0085\u2028\u2029]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, 200)
    const html = notification.content?.html
    const text = notification.content?.text
    if (!notification.to || !subject || (!html && !text)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Email "${notification.template}" has no recipient, subject or body`)
    }
    const from = notification.from || this.options_.from || "CarsiPazar <orders@carsipazar.co.uk>"
    const replyTo = (SELLER_TEMPLATES.has(String(notification.template)) ? this.options_.sellerReplyTo : undefined) || this.options_.replyTo || undefined

    if (this.options_.apiKey) {
      const idempotencyKey = (notification as any).idempotency_key || undefined
      const { data, error } = await this.client().emails.send(
        { from, to: [notification.to], subject, html: html || undefined, text: text || undefined, ...(replyTo ? { replyTo } : {}) },
        idempotencyKey ? { idempotencyKey: String(idempotencyKey).slice(0, 256) } : undefined
      )
      if (error) {
        // Resend's error message and name only: never the body.
        throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Resend refused "${notification.template}": ${error.name || ""} ${error.message || ""}`.trim())
      }
      this.logger_.info(`[email] sent "${notification.template}" via Resend (id ${data?.id})`)
      return { id: data?.id }
    }

    // Dry run: write the email to disk.
    const dir = this.options_.dryRunDir as string
    await fs.mkdir(dir, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, "-")
    const id = `dry_${crypto.randomBytes(6).toString("hex")}`
    const base = path.join(dir, `${stamp}-${notification.template || "email"}-${id}`)
    if (html) await fs.writeFile(`${base}.html`, html, "utf8")
    if (text) await fs.writeFile(`${base}.txt`, text, "utf8")
    await fs.writeFile(
      `${base}.json`,
      JSON.stringify({ id, to: notification.to, from, reply_to: replyTo ?? null, subject, template: notification.template, data: notification.data ?? {} }, null, 2),
      "utf8"
    )
    this.logger_.info(`[email] dry run: wrote "${notification.template}" to ${base}.html`)
    return { id }
  }
}

export default CarsiPazarEmailProviderService
