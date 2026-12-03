import { HttpTypes } from "@medusajs/types"
import { Metadata } from "next"
import { headers } from "next/headers"

import { buildHreflangAlternates } from "@/lib/helpers/hreflang"
import { localTitle } from "@/lib/i18n/local-text"
import { getMessages } from "@/lib/i18n/server"
import { SITE_NAME } from "@/lib/site"

export const generateProductMetadata = async (
  product: HttpTypes.StoreProduct,
  locale: string,
  shop?: string
): Promise<Metadata> => {
  const headersList = await headers()
  const host = headersList.get("host")
  const protocol = headersList.get("x-forwarded-proto") || "https"
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `${protocol}://${host}`

  const { canonical, languages } = buildHreflangAlternates({
    baseUrl,
    path: `/products/${product?.handle}`,
    locale,
  })
  const { t } = getMessages(locale)
  // /tr shows the Turkish title where the product has one; /gb is the English title as before
  const title = localTitle(product, locale)

  return {
    title: shop ? `${title} | ${shop}` : title,
    description: shop
      ? t('product.metaDescShop', { title, shop, site: SITE_NAME })
      : t('product.metaDesc', { title, site: SITE_NAME }),
    robots: "index, follow",
    metadataBase: new URL(baseUrl),
    alternates: {
      canonical,
      languages,
    },

    openGraph: {
      title,
      description: `${title} - ${SITE_NAME}`,
      url: canonical,
      siteName: SITE_NAME,
      images: [
        {
          url:
            product?.thumbnail ||
            `${protocol}://${host}/images/placeholder.svg`,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: `${title} - ${SITE_NAME}`,
      images: [
        product?.thumbnail || `${protocol}://${host}/images/placeholder.svg`,
      ],
    },
  }
}

export const generateCategoryMetadata = async (
  category: HttpTypes.StoreProductCategory
) => {
  const headersList = await headers()
  const host = headersList.get("host")
  const protocol = headersList.get("x-forwarded-proto") || "https"

  return {
    robots: "index, follow",
    metadataBase: new URL(
      `${protocol}://${host}/categories/${category.handle}`
    ),
    title: `${category.name} Category`,
    description: `${category.name} Category - ${SITE_NAME}`,

    openGraph: {
      title: category.name,
      description: `${category.name} Category - ${SITE_NAME}`,
      url: `${protocol}://${host}/categories/${category.handle}`,
      siteName: SITE_NAME,
      images: [
        {
          url:
            `${protocol}://${host}/images/placeholder.svg`,
          width: 1200,
          height: 630,
          alt: category.name,
        },
      ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: category.name,
      description: `${category.name} Category - ${SITE_NAME}`,
      images: [
        `${protocol}://${host}/images/placeholder.svg`,
      ],
    },
  }
}
