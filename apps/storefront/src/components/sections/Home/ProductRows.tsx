import { HttpTypes } from '@medusajs/types';

import { ProductCard } from '@/components/organisms/ProductCard/ProductCard';
import { ScrollCarousel } from '@/components/organisms/ScrollCarousel/ScrollCarousel';
import { collectNavIds, type NavNode } from '@/lib/data/categories';
import { getCategoryStats } from '@/lib/data/category-counts';
import { getNewest, type CardInfo } from '@/lib/data/listing';
import { countryOf } from '@/lib/i18n/locale';

type Heading = { heading: string; viewAll?: { label: string; href: string } };

const CARD = 'w-full min-w-0 lg:w-full';

const cardTitles = (m: Record<string, unknown> | null | undefined) => {
  const out: Record<string, string> = {};
  if (typeof m?.title_tr === 'string') out.title_tr = m.title_tr;
  if (typeof m?.title_en === 'string') out.title_en = m.title_en;
  return Object.keys(out).length ? out : null;
};

/** Cards only need a handful of fields; keep just those so the page does not send whole products to the browser twice. */
const toCardProduct = (p: HttpTypes.StoreProduct) =>
  ({
    id: p.id,
    title: p.title,
    // only the translated titles travel with the card (not the whole metadata)
    metadata: cardTitles(p.metadata),
    handle: p.handle,
    thumbnail: p.thumbnail,
    images: (p.images ?? []).slice(0, 2).map((i) => ({ id: i.id, url: i.url })),
    variants: []
  }) as unknown as HttpTypes.StoreProduct;

/**
 * Newest products across the whole shop (at most two per department, so no one department takes over),
 * or newest in one department (its whole category subtree). Each card shows its shop and that shop's price.
 */
export async function ProductRow({
  locale,
  department,
  heading,
  viewAll
}: Heading & { locale: string; department?: NavNode }) {
  let products: HttpTypes.StoreProduct[];
  let shops: Record<string, CardInfo>;
  if (department) {
    ({ products, shops } = await getNewest({ countryCode: countryOf(locale), categoryIds: collectNavIds(department) }, 12));
  } else {
    const [{ mixedNew }, everything] = await Promise.all([getCategoryStats(), getNewest({ countryCode: countryOf(locale) }, 500)]);
    const byId = new Map(everything.products.map((p) => [p.id, p]));
    products = mixedNew.map((id) => byId.get(id)).filter((p): p is HttpTypes.StoreProduct => !!p).slice(0, 12);
    shops = everything.shops;
  }
  if (!products.length) return null;
  return (
    <ScrollCarousel heading={heading} viewAll={viewAll ? { ...viewAll, href: `/${locale}${viewAll.href}` } : undefined}>
      {products.map((p) => (
        <ProductCard key={p.id} product={toCardProduct(p)} info={shops[p.id]} className={CARD} />
      ))}
    </ScrollCarousel>
  );
}
