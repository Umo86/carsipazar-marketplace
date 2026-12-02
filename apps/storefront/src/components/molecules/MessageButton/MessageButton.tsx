"use client"

import dynamic from "next/dynamic"

import { CHAT_ENABLED } from "@/lib/flow"

const MessageButtonInner = dynamic(() => import("./MessageButtonInner"), { ssr: false })

/** Shows the message link only when chat is switched on. The chat code is loaded only then. */
export const MessageButton = () => (CHAT_ENABLED ? <MessageButtonInner /> : null)
