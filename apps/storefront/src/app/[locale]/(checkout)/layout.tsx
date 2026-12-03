import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { LanguageSwitch } from "@/components/molecules/LanguageSwitch/LanguageSwitch"
import { Logo } from "@/components/atoms/Logo/Logo"
import { getMessages } from "@/lib/i18n/server"

export default async function CheckoutLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode
  params: Promise<{ locale: string }>
}>) {
  const { t } = getMessages((await params).locale)
  return (
    <>
      <header className="border-b border-line">
        <div className="wrap relative flex h-16 items-center justify-center">
          <LocalizedClientLink href="/cart" className="btn btn-secondary absolute left-4 md:left-6 lg:left-10" data-testid="back-to-bag">
            {t('checkout.backToBag')}
          </LocalizedClientLink>
          <LocalizedClientLink href="/" aria-label={t('header.homeLabel')} className="cp-logo-link flex min-h-11 items-center max-sm:hidden">
            <Logo className="text-[20px]" />
          </LocalizedClientLink>
          {/* Same link component as the main header: keeps the page and the step, and the bag is the same in both languages. */}
          <LanguageSwitch className="absolute right-4 text-[13px] md:right-6 lg:right-10" testId="checkout-language-switch" />
        </div>
      </header>
      {children}
    </>
  )
}
