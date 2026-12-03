"use client"

import { Suspense } from "react"
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { BagLine, ShopHeading } from "@/components/flow/BagLine"
import { useCartContext } from "@/components/providers"
import { useCartDrawer } from "@/components/providers/Cart/drawer"
import { useT } from "@/components/providers/Locale/LocaleProvider"
import { CloseIcon } from "@/icons"
import { groupByShop } from "@/lib/flow-cart"
import { filterValidCartItems } from "@/lib/helpers/filter-valid-cart-items"
import { convertToLocale } from "@/lib/helpers/money"

export const CartDrawer = () => {
  const { closeDrawer, isDrawerOpen } = useCartDrawer()
  const { t } = useT()

  return (
    <Dialog open={isDrawerOpen} onClose={closeDrawer} className="relative z-50" aria-label={t("bag.yourBag")}>
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/30 transition-opacity duration-200 ease-out data-[closed]:opacity-0"
      />
      <div className="fixed inset-y-0 right-0 flex w-full max-w-md">
        <DialogPanel
          transition
          className="flex h-full w-full flex-col bg-paper shadow-lg transition-transform duration-300 ease-out data-[closed]:translate-x-full"
          data-testid="cart-drawer"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <DialogTitle as="h2" className="heading-md">
              {t("bag.yourBag")}
            </DialogTitle>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label={t("bag.close")}
              className="flex h-11 w-11 cursor-pointer items-center justify-center"
              data-testid="cart-drawer-close"
            >
              <CloseIcon size={20} />
            </button>
          </div>
          <Suspense
            fallback={
              <div aria-busy="true" role="status" className="flex flex-1 items-center justify-center text-soft">
                {t("bag.loading")}
              </div>
            }
          >
            <CartDrawerContent />
          </Suspense>
        </DialogPanel>
      </div>
    </Dialog>
  )
}

const CartDrawerContent = () => {
  const { cart, isUpdating, isLinePending } = useCartContext()
  const { closeDrawer } = useCartDrawer()
  const { t } = useT()

  const items = filterValidCartItems(cart?.items)
  const currencyCode = cart?.currency_code || "gbp"
  const shops = groupByShop({ items }, t("common.shop"))

  if (!items.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-8 text-center" data-testid="cart-drawer-empty">
        <h3 className="heading-md">{t("bag.empty")}</h3>
        <LocalizedClientLink href="/categories" onClick={closeDrawer} className="btn btn-primary" data-testid="cart-drawer-continue-shopping">
          {t("bag.continueShopping")}
        </LocalizedClientLink>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-4" data-testid="cart-drawer-items">
        {shops.map((shop) => (
          <section key={shop.key} className="mb-4" aria-label={t("bag.itemsFrom", { name: shop.name })}>
            <ShopHeading name={shop.name} handle={shop.handle} onNavigate={closeDrawer} />
            <ul className="divide-y divide-line">
              {shop.items.map((item) => (
                <BagLine key={item.id} item={item} currencyCode={currencyCode} size="drawer" pending={isLinePending(item)} onNavigate={closeDrawer} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <footer className="flex flex-col gap-4 border-t border-line px-4 py-4">
        <div aria-busy={isUpdating || undefined}>
          <div className="flex items-baseline justify-between">
            <span className="text-[15px] font-medium">{t("bag.subtotal")}</span>
            {isUpdating ? (
              <span className="text-soft" data-testid="cart-drawer-total-updating">
                {t("bag.updating")}
              </span>
            ) : (
              <span className="price" data-testid="cart-drawer-total">
                {convertToLocale({ amount: cart?.item_subtotal || 0, currency_code: currencyCode })}
              </span>
            )}
          </div>
          <p className="mt-1 text-[13px] text-soft">{t("bag.deliveryAtCheckout")}</p>
        </div>
        {isUpdating ? (
          <button type="button" className="btn btn-primary w-full" disabled data-testid="cart-drawer-checkout">
            {t("bag.goToCheckout")}
          </button>
        ) : (
          <LocalizedClientLink href="/checkout?step=address" onClick={closeDrawer} className="btn btn-primary w-full" data-testid="cart-drawer-checkout">
            {t("bag.goToCheckout")}
          </LocalizedClientLink>
        )}
        <LocalizedClientLink href="/cart" onClick={closeDrawer} className="btn btn-secondary w-full" data-testid="cart-drawer-view-cart">
          {t("bag.viewBag")}
        </LocalizedClientLink>
      </footer>
    </div>
  )
}
