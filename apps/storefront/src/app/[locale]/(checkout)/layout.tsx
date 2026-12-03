import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { Wordmark } from "@/components/atoms/Wordmark/Wordmark"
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
          <LocalizedClientLink href="/" aria-label={t('header.homeLabel')}>
            <Wordmark className="text-[22px] max-sm:hidden" />
          </LocalizedClientLink>
        </div>
      </header>
      {children}
    </>
  )
}
