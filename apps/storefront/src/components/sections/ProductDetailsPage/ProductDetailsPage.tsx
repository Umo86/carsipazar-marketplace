import { HttpTypes } from '@medusajs/types';
import { TrackView } from "@/components/molecules/TrackView/TrackView"
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ProductBuy } from '@/components/organisms/ProductBuy/ProductBuy';
import { TranslatedDescription } from '@/components/organisms/TranslatedDescription/TranslatedDescription';
import { ProductGallery } from '@/components/organisms/ProductGallery/ProductGallery';
import { ProductRail } from '@/components/organisms/ProductGrid/ProductRail';
import { Breadcrumb } from '@/components/sections/Listing/Listing';
import { findCategory, getCategoryTree, pathTo, subtreeIds, childrenOf } from '@/lib/data/category-tree';
import { retrieveCustomer } from '@/lib/data/customer';
import { getNewest, type CardInfo } from '@/lib/data/listing';
import { listOffers } from '@/lib/data/offers';
import { listProducts } from '@/lib/data/products';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { StoreOffer, getBuyboxWinner, isPurchasable, rankOffers } from '@/lib/helpers/buybox';
import { getOfferPrice } from '@/lib/helpers/get-card-price';
import { sanitizeRichText } from '@/lib/helpers/sanitize-rich-text';
import { facetLabel, facetValue, localizeTree } from '@/lib/i18n/catalogue';
import { countryOf } from '@/lib/i18n/locale';
import { autoTranslatedDescription } from '@/lib/i18n/auto-translation';
import { localDescription, localTitle } from '@/lib/i18n/local-text';
import { getMessages } from '@/lib/i18n/server';
import { SITE_NAME } from '@/lib/site';

const PRODUCT_PAGE_FIELDS =
  '+metadata,*variants.calculated_price,+variants.inventory_quantity,*variants.options,*variants.options.option,*options,*options.values,*images,*categories,*product_attribute_values,*product_attribute_values.attribute,+material';

const Disclosure = ({ title, children, open = false, id }: { title: string; children: React.ReactNode; open?: boolean; id: string }) => (
  <details open={open} className="group border-b border-line first:border-t" data-testid={`accordion-${id}`}>
    <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between text-[15px] font-medium [&::-webkit-details-marker]:hidden">
      {title}
      <span aria-hidden="true" className="text-[20px] leading-none group-open:hidden">+</span>
      <span aria-hidden="true" className="hidden text-[20px] leading-none group-open:inline">&minus;</span>
    </summary>
    <div className="pb-5 text-[15px] leading-6">{children}</div>
  </details>
);

type PageSearch = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export const ProductDetailsPage = async ({
  handle,
  locale,
  search = {}
}: {
  handle: string;
  locale: string;
  search?: PageSearch;
}) => {
  const { t } = getMessages(locale);
  const country = countryOf(locale);
  const userPromise = retrieveCustomer();

  const product = await listProducts({
    countryCode: country,
    queryParams: { handle: [handle], limit: 1, fields: PRODUCT_PAGE_FIELDS } as never
  }).then(({ response }) => response.products[0]);

  if (!product) notFound();
  const title = localTitle(product, locale);
  const description = localDescription(product, locale);
  const autoText = autoTranslatedDescription(product, locale);

  const [{ offers }, user, tree] = await Promise.all([
    listOffers({ productId: product.id, countryCode: country }),
    userPromise,
    getCategoryTree().then((tr) => localizeTree(tr, locale))
  ]);
  const ranked = rankOffers(offers as StoreOffer[]);
  const winner = getBuyboxWinner(ranked);
  // "More from <shop>" follows the shop the shopper arrived from (?offer=), else the best-priced shop.
  const arrivedOffer = ranked.find((o) => o.id === one(search.offer));
  const defaultShop = (arrivedOffer ?? winner)?.seller as { id?: string; name?: string; handle?: string } | undefined;

  // Breadcrumb from the product's deepest category.
  const categories = (product.categories ?? [])
    .map((c) => findCategory(tree, c.handle))
    .filter((c): c is NonNullable<typeof c> => !!c)
    .map((c) => pathTo(tree, c))
    .sort((a, b) => b.length - a.length);
  const trail = categories[0] ?? [];
  const crumbs = [
    { label: t('crumb.home'), path: '' },
    ...trail.map((c) => ({ label: c.name, path: `/categories/${c.handle}` })),
    { label: title }
  ];

  // Rails: the same shop (only that shop's offers), and similar items: same category first, then its group, then the department.
  const levels = [...trail].reverse();
  const [sameShop, similar] = await Promise.all([
    defaultShop?.id ? getNewest({ countryCode: country, sellerId: defaultShop.id }, 13) : Promise.resolve({ products: [], shops: {} }),
    (async () => {
      const picked: HttpTypes.StoreProduct[] = [];
      const shops: Record<string, CardInfo> = {};
      for (const level of levels) {
        if (picked.length >= 12) break;
        const res = await getNewest({ countryCode: country, categoryIds: subtreeIds(tree, level) }, 40);
        for (const p of res.products) {
          if (p.id === product.id || picked.some((x) => x.id === p.id)) continue;
          picked.push(p);
          if (res.shops[p.id]) shops[p.id] = res.shops[p.id];
          if (picked.length >= 12) break;
        }
      }
      return { products: picked, shops };
    })()
  ]);
  const notThis = (p: HttpTypes.StoreProduct) => p.id !== product.id;
  const sameShopProducts = sameShop.products.filter(notThis).slice(0, 12);
  const similarProducts = similar.products.slice(0, 12);
  void childrenOf;

  const baseUrl = getBaseUrl();
  const images = (product.images ?? []) as { id?: string; url: string }[];
  const gallery = images.length ? images : product.thumbnail ? [{ url: product.thumbnail }] : [];

  const details = ((product as unknown as { product_attribute_values?: { name: string; attribute?: { name: string; handle: string; is_variant_axis?: boolean } }[] }).product_attribute_values ?? []);
  const grouped = new Map<string, string[]>();
  const optionLabels = new Set((product.options ?? []).map((o) => (o.title.toLowerCase() === 'color' ? 'colour' : o.title.toLowerCase())));
  for (const d of details) {
    const label = d.attribute?.name === 'Color' ? 'Colour' : d.attribute?.name;
    if (!label || label === 'Size' || optionLabels.has(label.toLowerCase())) continue;
    const shownLabel = facetLabel(locale, label);
    grouped.set(shownLabel, [...(grouped.get(shownLabel) ?? []), facetValue(locale, d.attribute?.handle ?? '', d.name)]);
  }

  // Offers in the structured data follow the chosen variant when the address names one; otherwise a price range, no sku.
  const wanted: Record<string, string> = {};
  for (const o of product.options ?? []) {
    const v = one(search[o.title.toLowerCase()]);
    if (v) wanted[o.title.toLowerCase()] = v;
  }
  const chosenVariant =
    Object.keys(wanted).length && Object.keys(wanted).length === (product.options ?? []).length
      ? (product.variants ?? []).find((v) => Object.entries(wanted).every(([k, val]) => v.options?.some((o) => o.option?.title?.toLowerCase() === k && o.value === val)))
      : undefined;
  const priced = ranked.filter((o) => o.calculated_price);
  const forVariant = chosenVariant ? priced.filter((o) => o.variant_id === chosenVariant.id) : priced;
  const amounts = forVariant.map((o) => getOfferPrice(o.calculated_price).amount).filter((a): a is number => a !== null);
  const currency = forVariant[0] ? getOfferPrice(forVariant[0].calculated_price).currency : 'GBP';
  const url = `${baseUrl}/${locale}/products/${product.handle}`;
  const availability = forVariant.some(isPurchasable) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: title,
    description: description ? description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : title,
    image: gallery.map((i) => i.url),
    ...(chosenVariant?.sku ? { sku: chosenVariant.sku } : {}),
    url,
    offers: chosenVariant
      ? forVariant.map((o) => {
          const price = getOfferPrice(o.calculated_price);
          return {
            '@type': 'Offer',
            price: price.amount,
            priceCurrency: price.currency,
            availability: isPurchasable(o) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            url,
            sku: chosenVariant.sku || undefined,
            seller: o.seller?.name ? { '@type': 'Organization', name: (o.seller as { name?: string }).name } : undefined
          };
        })
      : amounts.length
        ? [
            {
              '@type': 'Offer',
              price: Math.min(...amounts),
              priceCurrency: currency,
              priceSpecification: {
                '@type': 'PriceSpecification',
                minPrice: Math.min(...amounts),
                maxPrice: Math.max(...amounts),
                priceCurrency: currency
              },
              availability,
              url
            }
          ]
        : undefined
  };
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.label,
      ...(i < crumbs.length - 1 ? { item: `${baseUrl}/${locale}${c.path}` } : {})
    }))
  };

  return (
    <div className="wrap py-6 md:py-8" data-testid="product-details-page">
      <script id="ld-product" type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script id="ld-breadcrumbs-product" type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      {/* TRACK_VIEW */}
      <TrackView product={product} />
      <Breadcrumb locale={locale} items={crumbs} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
        <ProductGallery images={gallery} title={title} />
        <ProductBuy product={product} offers={ranked} locale={locale} user={user}>
          <Disclosure id="description" title={t('product.description')} open>
            {description && autoText ? (
              <TranslatedDescription
                translatedHtml={sanitizeRichText(description)}
                originalHtml={sanitizeRichText(autoText.original)}
                from={autoText.from}
                to={autoText.to}
              />
            ) : description ? (
              <div className="product-details" dangerouslySetInnerHTML={{ __html: sanitizeRichText(description) }} />
            ) : (
              <p className="text-soft">{t('product.noDescription')}</p>
            )}
            {grouped.size ? (
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-[14px]" data-testid="product-attributes">
                {[...grouped.entries()].map(([label, values]) => (
                  <div key={label} className="contents">
                    <dt className="text-soft">{label}</dt>
                    <dd>{[...new Set(values)].join(', ')}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </Disclosure>
          <Disclosure id="delivery" title={t('product.delivery')}>
            <p>
              {t('product.deliveryText')}
            </p>
            <p className="mt-3">
              <Link href={`/${locale}/help/delivery`} className="underline underline-offset-4">
                {t('product.deliveryMore')}
              </Link>
            </p>
          </Disclosure>
          <Disclosure id="returns" title={t('product.returns')}>
            <p>
              {t('product.returnsText')}
            </p>
            <p className="mt-3">
              <Link href={`/${locale}/help/returns`} className="underline underline-offset-4">
                {t('product.returnsMore')}
              </Link>
            </p>
          </Disclosure>
        </ProductBuy>
      </div>

      {sameShopProducts.length >= 4 ? (
        <ProductRail
          title={defaultShop?.name ? t('product.moreFrom', { name: defaultShop.name }) : t('product.moreFromShop')}
          products={sameShopProducts}
          shops={sameShop.shops}
        />
      ) : null}
      {similarProducts.length >= 4 ? <ProductRail title={t('product.mayLike')} products={similarProducts} shops={similar.shops} /> : null}
    </div>
  );
};

export const ProductDetailsPageSkeleton = () => (
  <div aria-busy="true" className="wrap grid gap-8 py-8 lg:grid-cols-[1.15fr_1fr]" data-testid="product-details-page-skeleton">
    <div className="aspect-[3/4] w-full animate-pulse bg-mist" />
    <div className="h-96 w-full animate-pulse bg-mist" />
  </div>
);

void SITE_NAME;
