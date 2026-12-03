import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import crypto from "crypto"
import { urls } from "../lib/email/config"
import { langOf } from "../lib/email/format"
import { safely, sendEmail } from "../lib/email/send"
import { memberInvite, sellerApproved } from "../lib/email/templates"

type Payload = { id: string; token?: string; expires_at?: string }

// member_invite.created -> invitation to join a shop's team (link into the seller panel's /invite page).
// seller.approved       -> "your shop is approved" to the shop's email.
export default async function sellerEventsEmail({ event, container }: SubscriberArgs<Payload>) {
  await safely(container, event.name, async () => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const u = urls()
    if (event.name === "member_invite.created") {
      if (!event.data.token) return
      const { data } = await query.graph({
        entity: "member_invite",
        fields: ["id", "email", "accepted", "expires_at", "metadata", "seller.name", "seller.metadata"],
        filters: { id: event.data.id },
      })
      const invite = data?.[0] as any
      if (!invite?.email || invite.accepted) return
      const lang = langOf(invite.metadata?.lang, invite.seller?.metadata?.lang)
      const expires = invite.expires_at ? new Date(invite.expires_at).toLocaleDateString(lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }) : null
      // A resent invite has a new token: one email per token. Only a hash of the token is kept (as the reset email does).
      const tokenId = crypto.createHash("sha256").update(String(event.data.token)).digest("hex").slice(0, 32)
      const key = `member-invite:${invite.id}:${tokenId}`
      await sendEmail(container, {
        to: invite.email,
        template: "member-invite",
        content: memberInvite({ lang, shopName: invite.seller?.name || "CarsiPazar", url: `${u.vendor}/invite?token=${encodeURIComponent(event.data.token)}`, expires }),
        idempotencyKey: key,
        data: { invite_id: invite.id },
        retryable: false, // the content holds a one-time link: it is never stored for a retry
        resourceId: invite.id,
        resourceType: "member_invite",
      })
      return
    }
    if (event.name === "seller.approved") {
      const { data } = await query.graph({ entity: "seller", fields: ["id", "name", "email", "metadata"], filters: { id: event.data.id } })
      const seller = data?.[0] as any
      if (!seller?.email) return
      await sendEmail(container, {
        to: seller.email,
        template: "seller-approved",
        content: sellerApproved({ lang: langOf(seller.metadata?.lang), shopName: seller.name, url: `${u.vendor}/login` }),
        idempotencyKey: `seller-approved:${seller.id}`,
        data: { seller_id: seller.id },
        resourceId: seller.id,
        resourceType: "seller",
      })
    }
  })
}

export const config: SubscriberConfig = {
  event: ["member_invite.created", "seller.approved"],
  context: { subscriberId: "carsipazar-email-seller-events" },
}
