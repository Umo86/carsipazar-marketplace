"use client"

import React, { useMemo } from "react"

import { HttpTypes } from "@medusajs/types"
import { loadStripe } from "@stripe/stripe-js/pure"
import { useSearchParams } from "next/navigation"

import { isStripeCard } from "@/components/flow/stripe/ids"

import StripeWrapper from "./StripeWrapper"

type PaymentWrapperProps = {
  cart: HttpTypes.StoreCart
  children: React.ReactNode
  /** True only when the cart's region offers a Stripe payment provider. */
  stripeAvailable?: boolean
}

const stripeKey = process.env.NEXT_PUBLIC_STRIPE_KEY

// Stripe's script is requested only on the payment step, and only when the region offers Stripe.
const PaymentWrapper: React.FC<PaymentWrapperProps> = ({ cart, children, stripeAvailable }) => {
  const step = useSearchParams().get("step")
  const wanted = !!stripeAvailable && !!stripeKey && (step === "payment" || step === "review")
  const stripePromise = useMemo(() => (wanted ? loadStripe(stripeKey as string) : null), [wanted])

  const paymentSession = cart.payment_collection?.payment_sessions?.find((s) => s.status === "pending")

  if (isStripeCard(paymentSession?.provider_id) && paymentSession && stripePromise) {
    return (
      <StripeWrapper paymentSession={paymentSession} stripeKey={stripeKey} stripePromise={stripePromise}>
        {children}
      </StripeWrapper>
    )
  }

  return <div>{children}</div>
}

export default PaymentWrapper
