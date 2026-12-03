import type { MedusaContainer } from "@medusajs/framework/types"
import { retryFailedEmails } from "../lib/email/send"

// Every 10 minutes: retry emails that failed in the last 24 hours (3 retries at most each, never twice).
export default async function emailRetryJob(container: MedusaContainer) {
  await retryFailedEmails(container)
}

export const config = {
  name: "carsipazar-email-retry",
  schedule: "*/10 * * * *",
}
