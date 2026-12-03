"use client"

import { useCartContext } from "@/components/providers"
import { useCartDrawer } from "@/components/providers/Cart/drawer"
import { useT } from "@/components/providers/Locale/LocaleProvider"
import { CartIcon } from "@/icons"

export const CartButton = () => {
  const { cart } = useCartContext()
  const { t, tn } = useT()
  const { openDrawer } = useCartDrawer()

  const count = cart?.items?.reduce((acc, item) => acc + item.quantity, 0) || 0

  return (
    <button
      type="button"
      onClick={openDrawer}
      className="relative flex h-11 min-w-11 cursor-pointer items-center justify-center gap-3 px-2.5"
      aria-label={count > 0 ? tn("bag.openWithCount", count) : t("bag.open")}
      aria-haspopup="dialog"
      data-testid="header-cart-button"
    >
      <span className="relative flex">
        <CartIcon size={22} />
        {count > 0 && (
          <span
            className="absolute -right-2.5 -top-2.5 flex h-[18px] min-w-[18px] items-center justify-center bg-ink px-1 text-[12px] font-medium leading-none text-paper"
            data-testid="header-cart-count"
            aria-hidden="true"
          >
            {count}
          </span>
        )}
      </span>
      <span className="hidden pl-1.5 text-[14px] font-medium lg:inline">{t("bag.title")}</span>
    </button>
  )
}
