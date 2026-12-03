"use client"

import { useUnreads } from "@talkjs/react"

import { Badge } from "@/components/atoms/Badge/Badge"
import { useT } from "@/components/providers/Locale/LocaleProvider"
import { MessageIcon } from "@/icons"

import LocalizedClientLink from "../LocalizedLink/LocalizedLink"

export default function MessageButtonInner() {
  const unreads = useUnreads()
  const { t } = useT()

  return (
    <LocalizedClientLink href="/user/messages" className="relative" aria-label={t("account.messages")}>
      <MessageIcon size={20} />
      {Boolean(unreads?.length) && (
        <Badge className="absolute -top-2 -right-2 w-4 h-4 p-0">{unreads?.length}</Badge>
      )}
    </LocalizedClientLink>
  )
}
