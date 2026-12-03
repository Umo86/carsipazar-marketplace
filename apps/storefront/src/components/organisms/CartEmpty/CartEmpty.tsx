import { getMessages } from "@/lib/i18n/server"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

export function CartEmpty({ locale }: { locale: string }) {
  const { t } = getMessages(locale)
  return (
    <div className="col-span-12 py-10" data-testid="cart-empty">
      <p className="heading-md">{t("bag.pageEmptyTitle")}</p>
      <p className="mt-2 text-soft">{t("bag.pageEmptyText")}</p>
      <LocalizedClientLink href="/categories" className="btn btn-primary mt-6">
        {t("bag.startShopping")}
      </LocalizedClientLink>
    </div>
  )
}
