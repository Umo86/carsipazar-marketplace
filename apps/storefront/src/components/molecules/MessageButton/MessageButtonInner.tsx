"use client"

import { useUnreads } from "@talkjs/react"

import { Badge } from "@/components/atoms/Badge/Badge"
import { MessageIcon } from "@/icons"

import LocalizedClientLink from "../LocalizedLink/LocalizedLink"

export default function MessageButtonInner() {
  const unreads = useUnreads()

  return (
    <LocalizedClientLink href="/user/messages" className="relative" aria-label="Messages">
      <MessageIcon size={20} />
      {Boolean(unreads?.length) && (
        <Badge className="absolute -top-2 -right-2 w-4 h-4 p-0">{unreads?.length}</Badge>
      )}
    </LocalizedClientLink>
  )
}
