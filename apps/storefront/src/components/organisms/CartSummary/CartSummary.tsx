"use client"

import { convertToLocale } from "@/lib/helpers/money"

/** Totals. Delivery reads "Worked out at checkout" until a delivery option is chosen; tax and discount only show when not zero. */
export const CartSummary = ({
  item_total,
  shipping_total,
  total,
  currency_code,
  tax,
  discount_total,
  deliveryChosen = false,
}: {
  item_total: number
  shipping_total: number
  total: number
  currency_code: string
  tax: number
  discount_total: number
  deliveryChosen?: boolean
}) => {
  const m = (amount: number) => convertToLocale({ amount, currency_code })
  return (
    <dl className="space-y-3 text-[15px]" data-testid="cart-summary">
      <div className="flex justify-between gap-4" data-testid="cart-summary-items">
        <dt className="text-soft">Items</dt>
        <dd>{m(item_total)}</dd>
      </div>
      <div className="flex justify-between gap-4" data-testid="cart-summary-delivery">
        <dt className="text-soft">Delivery</dt>
        <dd className={deliveryChosen ? undefined : "text-soft"}>{deliveryChosen ? m(shipping_total) : "Worked out at checkout"}</dd>
      </div>
      {tax > 0 ? (
        <div className="flex justify-between gap-4" data-testid="cart-summary-tax">
          <dt className="text-soft">Tax</dt>
          <dd>{m(tax)}</dd>
        </div>
      ) : null}
      {discount_total > 0 ? (
        <div className="flex justify-between gap-4" data-testid="cart-summary-discount">
          <dt className="text-soft">Discount</dt>
          <dd>{`-${m(discount_total)}`}</dd>
        </div>
      ) : null}
      <div className="flex justify-between gap-4 border-t border-line-strong pt-3 text-[17px] font-medium" data-testid="cart-summary-total">
        <dt>{deliveryChosen ? "Total" : "Subtotal"}</dt>
        <dd>{m(deliveryChosen ? total : item_total - discount_total)}</dd>
      </div>
    </dl>
  )
}
