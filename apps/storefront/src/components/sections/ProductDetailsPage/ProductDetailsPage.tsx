import { HttpTypes } from '@medusajs/types';
import { TrackView } from "@/components/molecules/TrackView/TrackView"
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ProductBuy } from '@/components/organisms/ProductBuy/ProductBuy';
import { ProductGallery } from '@/components/organisms/ProductGallery/ProductGallery';
import { ProductRail } from '@/components/organisms/ProductGrid/ProductRail';
import { Breadcrumb } from '@/components/sections/Listing/Listing';
import { findCategory, getCategoryTree, pathTo, subtreeIds, childrenOf } from '@/lib/data/category-tree';
import { retrieveCustomer } from '@/lib/data/customer';
import { getNewest } from '@/lib/data/listing';
import { listOffers } from '@/lib/data/offers';
import { listProducts } from '@/lib/data/products';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { StoreOffer, getBuyboxWinner, isPurchasable, rankOffers } from '@/lib/helpers/buybox';
import { getOfferPrice } from '@/lib/helpers/get-card-price';
import { sanitizeRichText } from '@/lib/helpers/sanitize-rich-text';
import { SITE_NAME } from '@/lib/site';

const PRODUCT_PAGE_FIELDS =
  '*variants.calculated_price,+variants.inventory_quantity,*variants.options,*variants.options.option,*options,*options.values,*images,*categories,*product_attribute_values,*product_attribute_values.attribute,+material';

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

export const ProductDetailsPage = async ({ handle, locale }: { handle: string; locale: string }) => {
  const userPromise = retrieveCustomer();

  const product = await listProducts({
    countryCode: locale,
    queryParams: { handle: [handle], limit: 1, fields: PRODUCT_PAGE_FIELDS } as never
  }).then(({ response }) => response.products[0]);

  if (!product) notFound();

  const [{ offers }, user, tree] = await Promise.all([
    listOffers({ productId: product.id, countryCode: locale }),
    userPromise,
    getCategoryTree()
  ]);
  const ranked = rankOffers(offers as StoreOffer[]);
  const winner = getBuyboxWinner(ranked);
  const defaultShop = winner?.seller as { id?: string; name?: string; handle?: string } | undefined;

  // Breadcrumb from the product's deepest category.
  const categories = (product.categories ?? [])
    .map((c) => findCategory(tree, c.handle))
    .filter((c): c is NonNullable<typeof c> => !!c)
    .map((c) => pathTo(tree, c))
    .sort((a, b) => b.length - a.length);
  const trail = categories[0] ?? [];
  const crumbs = [
    { label: 'Home', path: '' },
    ...trail.map((c) => ({ label: c.name, path: `/categories/${c.handle}` })),
    { label: product.title }
  ];

  // Carousels: same shop, and same category (widening to the group when the category is small).
  const leaf = trail[trail.length - 1];
  const [sameShop, similar] = await Promise.all([
    defaultShop?.id ? getNewest({ countryCode: locale, sellerId: defaultShop.id }, 13) : Promise.resolve({ products: [], shops: {} }),
    (async () => {
      if (!leaf) return { products: [] as HttpTypes.StoreProduct[], shops: {} as Record<string, string> };
      let scope = [leaf.id];
      let res = await getNewest({ countryCode: locale, categoryIds: scope }, 13);
      if (res.products.filter((p) => p.id !== product.id).length < 4 && trail.length > 1) {
        const parent = trail[trail.length - 2];
        scope = subtreeIds(tree, parent);
        res = await getNewest({ countryCode: locale, categoryIds: scope }, 13);
      }
      return res;
    })()
  ]);
  const notThis = (p: HttpTypes.StoreProduct) => p.id !== product.id;
  void childrenOf;

  const baseUrl = getBaseUrl();
  const images = (product.images ?? []) as { id?: string; url: string }[];
  const gallery = images.length ? images : product.thumbnail ? [{ url: product.thumbnail }] : [];

  const details = ((product as unknown as { product_attribute_values?: { name: string; attribute?: { name: string; handle: string; is_variant_axis?: boolean } }[] }).product_attribute_values ?? []);
  const grouped = new Map<string, string[]>();
  for (const d of details) {
    const label = d.attribute?.name === 'Color' ? 'Colour' : d.attribute?.name;
    if (!label || label === 'Size') continue;
    grouped.set(label, [...(grouped.get(label) ?? []), d.name]);
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description || product.title,
    image: gallery.map((i) => i.url),
    sku: product.variants?.[0]?.sku || undefined,
    url: `${baseUrl}/${locale}/products/${product.handle}`,
    offers: ranked
      .filter((o) => o.calculated_price)
      .map((o) => {
        const price = getOfferPrice(o.calculated_price);
        return {
          '@type': 'Offer',
          price: price.amount,
          priceCurrency: price.currency,
          availability: isPurchasable(o) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          url: `${baseUrl}/${locale}/products/${product.handle}`,
          seller: o.seller?.name ? { '@type': 'Organization', name: (o.seller as { name?: string }).name } : undefined
        };
      })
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
      <TrackView product={product} />
      <Breadcrumb locale={locale} items={crumbs} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
        <ProductGallery images={gallery} title={product.title} />
        <ProductBuy product={product} offers={ranked} locale={locale} user={user}>
          <Disclosure id="description" title="Description" open>
            {product.description ? (
              <div className="product-details" dangerouslySetInnerHTML={{ __html: sanitizeRichText(product.description) }} />
            ) : (
              <p className="text-soft">No description yet.</p>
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
          <Disclosure id="delivery" title="Delivery">
            <p>
              Each shop sends its own items, so delivery options and prices depend on the shop. You will see them, with their prices, at
              checkout once you have entered your address. Items from different shops can arrive separately.
            </p>
            <p className="mt-3">
              <Link href={`/${locale}/help/delivery`} className="underline underline-offset-4">
                Read more about delivery
              </Link>
            </p>
          </Disclosure>
          <Disclosure id="returns" title="Returns">
            <p>
              When you buy online you have a legal right to cancel within 14 days of receiving your order, with a few exceptions. Faulty items
              have their own rights.
            </p>
            <p className="mt-3">
              <Link href={`/${locale}/help/returns`} className="underline underline-offset-4">
                Returns and refunds
              </Link>
            </p>
          </Disclosure>
        </ProductBuy>
      </div>

      <ProductRail
        title={defaultShop?.name ? `More from ${defaultShop.name}` : 'More from this shop'}
        products={sameShop.products.filter(notThis).slice(0, 12)}
        shops={sameShop.shops}
      />
      <ProductRail title="You may also like" products={similar.products.filter(notThis).slice(0, 12)} shops={similar.shops} />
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
