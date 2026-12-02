import { HttpTypes } from '@medusajs/types';

import { ProductCard } from '@/components/organisms/ProductCard/ProductCard';
import { ScrollCarousel } from '@/components/organisms/ScrollCarousel/ScrollCarousel';
import { collectNavIds, type NavNode } from '@/lib/data/categories';
import { listProducts } from '@/lib/data/products';

type Heading = { heading: string; viewAll?: { label: string; href: string } };

const CARD = 'w-full min-w-0 lg:w-full';

/**
 * Cards only need a handful of fields. The full product (all attributes, options, metadata)
 * would be sent to the browser again as component props, so keep just what a card shows.
 */
const toCardProduct = (p: HttpTypes.StoreProduct) =>
  ({
    id: p.id,
    title: p.title,
    handle: p.handle,
    thumbnail: p.thumbnail,
    images: (p.images ?? []).slice(0, 2).map((i) => ({ id: i.id, url: i.url })),
    variants: (p.variants ?? []).map((v) => ({
      id: v.id,
      calculated_price: (v as { calculated_price?: unknown }).calculated_price,
      inventory_quantity: (v as { inventory_quantity?: number }).inventory_quantity
    }))
  }) as unknown as HttpTypes.StoreProduct;

/** Newest products across the whole shop, or newest in one department (its whole category subtree). */
export async function ProductRow({
  locale,
  department,
  heading,
  viewAll
}: Heading & { locale: string; department?: NavNode }) {
  const { response } = await listProducts({
    countryCode: locale,
    category_id: department ? collectNavIds(department) : undefined,
    queryParams: { limit: 12, order: '-created_at' }
  });
  if (!response.products.length) return null;
  return (
    <ScrollCarousel heading={heading} viewAll={viewAll ? { ...viewAll, href: `/${locale}${viewAll.href}` } : undefined}>
      {response.products.map((p) => (
        <ProductCard key={p.id} product={toCardProduct(p)} className={CARD} />
      ))}
    </ScrollCarousel>
  );
}
