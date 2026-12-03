import { Suspense } from "react"

import type { Metadata } from "next"
import { notFound } from "next/navigation"

import {
  ProductDetailsPage,
  ProductDetailsPageSkeleton,
} from "@/components/sections/ProductDetailsPage/ProductDetailsPage"
import { getOfferIndex, cheapestOffer, scopeOffers } from "@/lib/data/offer-index"
import { listProducts } from "@/lib/data/products"
import { generateProductMetadata } from "@/lib/helpers/seo"
import { countryOf } from "@/lib/i18n/locale"

// A handle that does not exist must answer 404 before the page starts streaming, so the lookup
// (and notFound) happens here, in generateMetadata, which Next resolves ahead of the response status.
export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string; locale: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}): Promise<Metadata> {
  const { handle, locale } = await params
  const offerParam = (await searchParams).offer
  const offerId = Array.isArray(offerParam) ? offerParam[0] : offerParam

  const prod = await listProducts({
    countryCode: countryOf(locale),
    queryParams: { handle: [handle], limit: 1 },
  }).then(({ response }) => response.products[0])

  if (!prod) notFound()

  const { byProduct } = await getOfferIndex()
  const offers = scopeOffers(byProduct[prod.id])
  // Arriving from a shop's own list (?offer=) names that shop in the title.
  const shop = (offers.find((o) => o.id === offerId) ?? cheapestOffer(offers))?.shop
  return generateProductMetadata(prod, locale, shop)
}

export default function ProductPage({ params, searchParams }: PageProps<"/[locale]/products/[handle]">) {
  return (
    <main id="main-content" className="container">
      <Suspense fallback={<ProductDetailsPageSkeleton />}>
        <ProductContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function ProductContent({
  params,
  searchParams,
}: Pick<PageProps<"/[locale]/products/[handle]">, "params" | "searchParams">) {
  const { handle, locale } = await params
  const search = await searchParams
  return <ProductDetailsPage handle={handle} locale={locale} search={search} />
}
