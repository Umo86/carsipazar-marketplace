import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { Wordmark } from "@/components/atoms/Wordmark/Wordmark"

export default async function CheckoutLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <>
      <header className="border-b border-line">
        <div className="wrap relative flex h-16 items-center justify-center">
          <LocalizedClientLink href="/cart" className="btn btn-secondary absolute left-4 md:left-6 lg:left-10" data-testid="back-to-bag">
            Back to bag
          </LocalizedClientLink>
          <LocalizedClientLink href="/" aria-label="CarsiPazar home">
            <Wordmark className="text-[22px] max-sm:hidden" />
          </LocalizedClientLink>
        </div>
      </header>
      {children}
    </>
  )
}
