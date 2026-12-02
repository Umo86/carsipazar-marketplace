import React, { useContext, useMemo, type JSX } from "react"

import { CardElement } from "@stripe/react-stripe-js"
import { StripeCardElementOptions } from "@stripe/stripe-js"

import SkeletonCardDetails from "./SkeletonCardDetails"
import { StripeContext } from "./StripeWrapper"

type PaymentContainerProps = {
  paymentProviderId: string
  selectedPaymentOptionId: string | null
  onSelect?: () => void
  paymentInfoMap: Record<string, { title: string; icon: JSX.Element }>
  children?: React.ReactNode
}

const PaymentContainer: React.FC<PaymentContainerProps> = ({
  paymentProviderId,
  selectedPaymentOptionId,
  onSelect,
  paymentInfoMap,
  children,
}) => {
  const checked = selectedPaymentOptionId === paymentProviderId
  return (
    <div className={`border px-4 py-3 ${checked ? "border-ink" : "border-line-strong"}`}>
      <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
        <input type="radio" name="payment" className="h-4 w-4 accent-[#111]" checked={checked} onChange={onSelect} />
        <span>{paymentInfoMap[paymentProviderId]?.title || paymentProviderId}</span>
      </label>
      {children}
    </div>
  )
}

export default PaymentContainer

export const StripeCardContainer = ({
  paymentProviderId,
  selectedPaymentOptionId,
  onSelect,
  paymentInfoMap,
  setCardBrand,
  setError,
  setCardComplete,
}: Omit<PaymentContainerProps, "children"> & {
  setCardBrand: (brand: string) => void
  setError: (error: string | null) => void
  setCardComplete: (complete: boolean) => void
}) => {
  const stripeReady = useContext(StripeContext)

  const options: StripeCardElementOptions = useMemo(
    () => ({
      style: { base: { fontFamily: "Outfit Variable, Helvetica Neue, Arial, sans-serif", fontSize: "15px", color: "#111111", "::placeholder": { color: "#5f5f5f" } } },
      classes: { base: "field-input" },
    }),
    []
  )

  return (
    <PaymentContainer
      paymentProviderId={paymentProviderId}
      selectedPaymentOptionId={selectedPaymentOptionId}
      onSelect={onSelect}
      paymentInfoMap={paymentInfoMap}
    >
      {selectedPaymentOptionId === paymentProviderId &&
        (stripeReady ? (
          <div className="mt-3">
            <p className="field-label">Card details</p>
            <CardElement
              options={options}
              onChange={(e) => {
                setCardBrand(e.brand && e.brand.charAt(0).toUpperCase() + e.brand.slice(1))
                setError(e.error?.message || null)
                setCardComplete(e.complete)
              }}
            />
          </div>
        ) : (
          <SkeletonCardDetails />
        ))}
    </PaymentContainer>
  )
}
