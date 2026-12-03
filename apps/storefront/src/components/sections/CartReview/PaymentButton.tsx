"use client"

import React, { useState } from "react"

import { HttpTypes } from "@medusajs/types"
import { useElements, useStripe } from "@stripe/react-stripe-js"
import { usePathname } from "next/navigation"

import { isStripeConnector } from "@/components/flow/stripe/ids"
import { StripeCardPay } from "@/components/flow/stripe/StripeCardPay"
import { useT } from "@/components/providers/Locale/LocaleProvider"
import { placeOrder } from "@/lib/data/cart"

import { isManual, isStripe } from "../../../lib/constants"

type PaymentButtonProps = {
  cart: HttpTypes.StoreCart
  ready: boolean
  /** Decided on the server (preview mode off, or this browser holds the checkout pass). */
  checkoutOpen: boolean
  "data-testid": string
}

const PaymentButton: React.FC<PaymentButtonProps> = ({ cart, ready, checkoutOpen }) => {
  const { t } = useT()
  // Preview without the owner's pass: nothing can be submitted. The server action refuses too.
  if (!checkoutOpen) {
    return (
      <div className="alert-line" data-testid="preview-checkout-off">
        <p>{t("preview.notice")}</p>
        <p className="mt-1">{t("preview.checkoutExtra")}</p>
      </div>
    )
  }

  const notReady =
    !ready ||
    !cart ||
    !cart.shipping_address ||
    !cart.billing_address ||
    !cart.email ||
    (cart.shipping_methods?.length ?? 0) < 1

  const paymentSession = cart.payment_collection?.payment_sessions?.[0]

  if (isStripeConnector(paymentSession?.provider_id)) return <StripeCardPay notReady={notReady} cart={cart} />
  if (isStripe(paymentSession?.provider_id)) return <StripePaymentButton notReady={notReady} cart={cart} />
  if (isManual(paymentSession?.provider_id)) return <PlaceOrderButton notReady={notReady} />
  return (
    <button type="button" disabled className="btn btn-primary w-full" data-testid="submit-order-button">
      {t("checkout.placeOrder")}
    </button>
  )
}

function usePlace() {
  const { t } = useT()
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const locale = usePathname().split("/")[1]

  const place = async () => {
    setSubmitting(true)
    setErrorMessage(null)
    try {
      const res = await placeOrder(locale)
      if (res && !res.ok) setErrorMessage(res.error?.message || t("checkout.orderFailed"))
    } catch (error: any) {
      if (error?.message !== "NEXT_REDIRECT" && !String(error?.digest || "").startsWith("NEXT_REDIRECT")) {
        setErrorMessage(error?.message?.replace("Error setting up the request: ", "") || t("checkout.orderFailed"))
      }
    } finally {
      setSubmitting(false)
    }
  }
  return { submitting, errorMessage, place }
}

const PlaceOrderButton = ({ notReady }: { notReady: boolean }) => {
  const { t } = useT()
  const { submitting, errorMessage, place } = usePlace()
  return (
    <>
      <button type="button" disabled={notReady || submitting} onClick={place} className="btn btn-primary w-full" data-testid="submit-order-button">
        {submitting ? t("checkout.placing") : t("checkout.placeOrder")}
      </button>
      {notReady ? <p className="mt-2 text-[13px] text-soft">{t("checkout.finishSteps")}</p> : null}
      <div role="alert">{errorMessage ? <p className="alert-line alert-error mt-3" data-testid="manual-payment-error-message">{errorMessage}</p> : null}</div>
    </>
  )
}

const StripePaymentButton = ({ cart, notReady }: { cart: HttpTypes.StoreCart; notReady: boolean }) => {
  const { t } = useT()
  const { submitting, errorMessage, place } = usePlace()
  const [paying, setPaying] = useState(false)
  const [stripeError, setStripeError] = useState<string | null>(null)
  const stripe = useStripe()
  const elements = useElements()
  const card = elements?.getElement("card")
  const session = cart.payment_collection?.payment_sessions?.find((s) => s.status === "pending")

  const handlePayment = async () => {
    if (!stripe || !elements || !card) return
    setPaying(true)
    setStripeError(null)
    const { error, paymentIntent } = await stripe.confirmCardPayment(session?.data.client_secret as string, {
      payment_method: {
        card,
        billing_details: {
          name: `${cart.billing_address?.first_name} ${cart.billing_address?.last_name}`,
          address: {
            city: cart.billing_address?.city ?? undefined,
            country: cart.billing_address?.country_code ?? undefined,
            line1: cart.billing_address?.address_1 ?? undefined,
            postal_code: cart.billing_address?.postal_code ?? undefined,
          },
          email: cart.email,
          phone: cart.billing_address?.phone ?? undefined,
        },
      },
    })
    setPaying(false)
    const status = (error?.payment_intent ?? paymentIntent)?.status
    if (status === "requires_capture" || status === "succeeded") return place()
    if (error) setStripeError(error.message || t("checkout.paymentDeclined"))
  }

  return (
    <>
      <button type="button" disabled={notReady || paying || submitting} onClick={handlePayment} className="btn btn-primary w-full" data-testid="submit-order-button">
        {paying || submitting ? t("checkout.placing") : t("checkout.placeOrder")}
      </button>
      <div role="alert">{stripeError || errorMessage ? <p className="alert-line alert-error mt-3" data-testid="stripe-payment-error-message">{stripeError || errorMessage}</p> : null}</div>
    </>
  )
}

export default PaymentButton
