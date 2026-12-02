import { HttpTypes } from '@medusajs/types';
import { cacheLife, cacheTag } from 'next/cache';

import { sdk } from '@/lib/client';
import { getCardPrice } from '@/lib/helpers/get-card-price';

import { CACHE_TAGS, cacheFailedRead } from './cache-tags';
import { getRegion } from './regions';

/**
 * Listing data for every grid page (categories, search, shop, sale, collection).
 *
 * How it works: the catalogue is small (about 110 products), so the whole set that
 * matches the page's scope (categories, search words, shop or collection) is fetched
 * once, kept in the server cache for a minute, and then filtered, sorted and paged in
 * memory. That is what makes price sorting correct across pages, and it is the only
 * way to filter by price, by "on sale" and by facet counts, because `/store/products`
 * cannot order or filter by price. If the catalogue grows past a few thousand products
 * this must move to a search index.
 */

export const LISTING_PAGE_SIZE = 24;
export type ListingSort = 'created_at' | 'price_asc' | 'price_desc';

const RESERVED = new Set(['query', 'page', 'sortBy', 'min_price', 'max_price']);

export type ListingScope = {
  countryCode: string;
  categoryIds?: string[];
  sellerId?: string;
  collectionId?: string;
  query?: string;
  /** Only products currently reduced. */
  onlySale?: boolean;
};

export type ListingParams = {
  filters: Record<string, string[]>;
  minPrice: number | null;
  maxPrice: number | null;
  sort: ListingSort;
  page: number;
};

export type FacetValue = { value: string; count: number; selected: boolean };
export type Facet = { handle: string; name: string; values: FacetValue[] };

export type ListingResult = {
  products: HttpTypes.StoreProduct[];
  count: number;
  page: number;
  pages: number;
  facets: Facet[];
  priceBounds: { min: number; max: number } | null;
  shops: Record<string, string>;
};

type RawParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export const parseListingParams = (raw: RawParams): ListingParams => {
  const filters: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (RESERVED.has(key) || value === undefined) continue;
    const parts = (Array.isArray(value) ? value : [value])
      .flatMap((v) => v.split(','))
      .map((v) => v.trim())
      .filter(Boolean);
    if (parts.length) filters[key] = Array.from(new Set(parts));
  }
  const num = (v: string | undefined) => {
    if (v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  const sortBy = first(raw.sortBy);
  return {
    filters,
    minPrice: num(first(raw.min_price)),
    maxPrice: num(first(raw.max_price)),
    sort: sortBy === 'price_asc' || sortBy === 'price_desc' ? sortBy : 'created_at',
    page: Math.max(Math.floor(Number(first(raw.page))) || 1, 1)
  };
};

/* ------------------------------------------------------------------ raw fetching */

const LISTING_FIELDS =
  'id,title,handle,thumbnail,created_at,*images,*variants.calculated_price,+variants.inventory_quantity,+variants.offer_id,*variants.options,*product_attribute_values,*product_attribute_values.attribute';

type ShopRef = { id: string; name: string; handle: string };

/** Offers carry the seller; products do not. One lean read gives product -> shops. */
const getShopIndex = async (): Promise<{ byOffer: Record<string, ShopRef>; byProduct: Record<string, ShopRef[]> }> => {
  'use cache';
  cacheLife({ stale: 30, revalidate: 60, expire: 600 });
  cacheTag(CACHE_TAGS.offers, CACHE_TAGS.sellers);

  const byOffer: Record<string, ShopRef> = {};
  const byProduct: Record<string, ShopRef[]> = {};
  const limit = 500;
  for (let offset = 0; offset < 10000; offset += limit) {
    const res = await (
      sdk.store.offers.query({
        fields: 'id,product_id,seller_id,+seller.name,+seller.handle',
        limit,
        offset,
        fetchOptions: { cache: 'no-store' }
      } as never) as unknown as Promise<{
        offers: { id: string; product_id: string; seller_id: string; seller?: { name?: string; handle?: string } }[];
        count: number;
      }>
    ).catch(() => null);
    if (!res) {
      cacheFailedRead();
      break;
    }
    for (const offer of res.offers) {
      const shop = { id: offer.seller_id, name: offer.seller?.name ?? '', handle: offer.seller?.handle ?? '' };
      byOffer[offer.id] = shop;
      const list = (byProduct[offer.product_id] ??= []);
      if (!list.some((s) => s.id === shop.id)) list.push(shop);
    }
    if (offset + limit >= res.count) break;
  }
  return { byOffer, byProduct };
};

export const getProductIdsForSeller = async (sellerId: string): Promise<string[]> => {
  const { byProduct } = await getShopIndex();
  return Object.entries(byProduct)
    .filter(([, shops]) => shops.some((s) => s.id === sellerId))
    .map(([productId]) => productId);
};

/** product id -> shop name shown on the card (the shop with the cheapest offer, else the first). */
export const withShops = async (products: HttpTypes.StoreProduct[]): Promise<Record<string, string>> => {
  const { byOffer, byProduct } = await getShopIndex();
  const result: Record<string, string> = {};
  for (const product of products) {
    let best: { offerId?: string; amount: number } | null = null;
    for (const variant of (product.variants ?? []) as (HttpTypes.StoreProductVariant & { offer_id?: string })[]) {
      const calc = variant.calculated_price as { calculated_amount?: number } | undefined;
      if (variant.offer_id && calc?.calculated_amount !== undefined && (!best || calc.calculated_amount < best.amount)) {
        best = { offerId: variant.offer_id, amount: calc.calculated_amount };
      }
    }
    const fromOffer = best?.offerId ? byOffer[best.offerId] : undefined;
    const shop = fromOffer ?? byProduct[product.id]?.[0];
    if (shop?.name) result[product.id] = shop.name;
  }
  return result;
};

const fetchAllProducts = async (scope: ListingScope): Promise<HttpTypes.StoreProduct[] | null> => {
  const region = await getRegion(scope.countryCode);
  if (!region?.id) return null;

  let productIds: string[] | undefined;
  if (scope.sellerId) {
    productIds = await getProductIdsForSeller(scope.sellerId);
    if (!productIds.length) return [];
  }

  const limit = 100;
  const base: Record<string, unknown> = {
    fields: LISTING_FIELDS,
    region_id: region.id,
    order: '-created_at',
    limit,
    ...(scope.query ? { q: scope.query } : {}),
    ...(scope.categoryIds?.length ? { category_id: scope.categoryIds } : {}),
    ...(scope.collectionId ? { collection_id: scope.collectionId } : {}),
    ...(productIds ? { id: productIds } : {}),
    fetchOptions: { cache: 'no-store' }
  };
  const read = (offset: number) =>
    (sdk.store.products.query({ ...base, offset } as never) as unknown as Promise<{
      products: HttpTypes.StoreProduct[];
      count: number;
    }>).catch(() => null);

  const firstPage = await read(0);
  if (!firstPage) return null;
  const all = [...firstPage.products];
  for (let offset = limit; offset < firstPage.count; offset += limit) {
    const next = await read(offset);
    if (!next) return null;
    all.push(...next.products);
  }
  return all;
};

const getScopeProducts = async (scope: ListingScope): Promise<HttpTypes.StoreProduct[]> => {
  'use cache';
  cacheLife({ stale: 30, revalidate: 60, expire: 600 });
  cacheTag(CACHE_TAGS.products, CACHE_TAGS.offers);

  const products = await fetchAllProducts(scope);
  if (products === null) {
    cacheFailedRead();
    return [];
  }
  return products;
};

/* ------------------------------------------------------------------ facets */

type FacetDef = { handle: string; name: string; values: string[] };

const getFacetDefs = async (): Promise<FacetDef[]> => {
  'use cache';
  cacheLife('hours');
  cacheTag(CACHE_TAGS.products);

  const res = await (
    sdk.store.productAttributes.query({
      is_filterable: true,
      limit: 100,
      fields: 'handle,name,rank,is_variant_axis,values.name,values.rank',
      fetchOptions: { cache: 'no-store' }
    } as never) as unknown as Promise<{
      product_attributes: { handle: string; name: string; rank?: number; values?: { name: string; rank?: number }[] }[];
    }>
  ).catch(() => {
    cacheFailedRead();
    return { product_attributes: [] };
  });

  return res.product_attributes
    .slice()
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
    .map((a) => ({
      handle: a.handle,
      name: a.name,
      values: (a.values ?? [])
        .slice()
        .sort((x, y) => (x.rank ?? 0) - (y.rank ?? 0))
        .map((v) => v.name)
    }));
};

const norm = (s: string) => s.trim().toLowerCase();

/** attribute handle -> set of lower-cased values this product has (variant options and attribute values). */
const productAttributeValues = (product: HttpTypes.StoreProduct): Map<string, Set<string>> => {
  const map = new Map<string, Set<string>>();
  const add = (handle: string, value: string) => {
    if (!handle || !value) return;
    const key = norm(handle);
    if (!map.has(key)) map.set(key, new Set());
    map.get(key)!.add(norm(value));
  };
  for (const variant of product.variants ?? []) {
    for (const option of variant.options ?? []) add(option.option?.title ?? '', option.value);
  }
  for (const entry of ((product as unknown as { product_attribute_values?: { name?: string; attribute?: { handle?: string } }[] })
    .product_attribute_values ?? [])) {
    add(entry.attribute?.handle ?? '', entry.name ?? '');
  }
  return map;
};

const matchesFilters = (
  values: Map<string, Set<string>>,
  filters: Record<string, string[]>,
  skip?: string
) =>
  Object.entries(filters).every(([handle, selected]) => {
    if (handle === skip) return true;
    const have = values.get(norm(handle));
    return !!have && selected.some((s) => have.has(norm(s)));
  });

/* ------------------------------------------------------------------ main entry */

export const getListing = async (scope: ListingScope, params: ListingParams): Promise<ListingResult> => {
  const [all, defs] = await Promise.all([getScopeProducts(scope), getFacetDefs()]);

  const entries = all.map((product) => ({
    product,
    price: getCardPrice(product),
    values: productAttributeValues(product)
  }));

  const inScope = scope.onlySale ? entries.filter((e) => e.price.onSale) : entries;

  const inPrice = (e: (typeof entries)[number]) =>
    (params.minPrice === null || (e.price.amount !== null && e.price.amount >= params.minPrice)) &&
    (params.maxPrice === null || (e.price.amount !== null && e.price.amount <= params.maxPrice));

  const matching = inScope.filter((e) => inPrice(e) && matchesFilters(e.values, params.filters));

  // Facets: values present in this scope, counted against every other active filter.
  const facets: Facet[] = [];
  const shownHandles = new Set<string>();
  for (const def of defs) {
    const handle = norm(def.handle);
    const counts = new Map<string, number>();
    for (const e of inScope) {
      if (!inPrice(e) || !matchesFilters(e.values, params.filters, def.handle)) continue;
      for (const v of e.values.get(handle) ?? []) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    const present = new Set<string>();
    for (const e of inScope) for (const v of e.values.get(handle) ?? []) present.add(v);
    const selected = new Set((params.filters[def.handle] ?? []).map(norm));
    const values = def.values
      .filter((v) => present.has(norm(v)))
      .map((v) => ({ value: v, count: counts.get(norm(v)) ?? 0, selected: selected.has(norm(v)) }))
      .filter((v) => v.count > 0 || v.selected);
    if (values.length) {
      facets.push({ handle: def.handle, name: def.name, values });
      shownHandles.add(def.handle);
    }
  }

  const sorted = [...matching];
  if (params.sort === 'price_asc' || params.sort === 'price_desc') {
    const dir = params.sort === 'price_asc' ? 1 : -1;
    sorted.sort((a, b) => {
      const x = a.price.amount;
      const y = b.price.amount;
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return (x - y) * dir;
    });
  } else {
    sorted.sort((a, b) => new Date(b.product.created_at as string).getTime() - new Date(a.product.created_at as string).getTime());
  }

  const count = sorted.length;
  const pages = Math.max(Math.ceil(count / LISTING_PAGE_SIZE), 1);
  const page = Math.min(params.page, pages);
  const slice = sorted.slice((page - 1) * LISTING_PAGE_SIZE, page * LISTING_PAGE_SIZE).map((e) => e.product);

  const amounts = inScope.map((e) => e.price.amount).filter((a): a is number => a !== null);
  const priceBounds = amounts.length ? { min: Math.floor(Math.min(...amounts)), max: Math.ceil(Math.max(...amounts)) } : null;

  return { products: slice, count, page, pages, facets, priceBounds, shops: await withShops(slice) };
};

/** Newest products in a scope, for carousels. */
export const getNewest = async (scope: ListingScope, limit = 12) => {
  const all = await getScopeProducts(scope);
  const products = [...all]
    .sort((a, b) => new Date(b.created_at as string).getTime() - new Date(a.created_at as string).getTime())
    .slice(0, limit);
  return { products, shops: await withShops(products) };
};

/** Number of products matching the scope and the active filters (for headings). */
export const countListing = async (scope: ListingScope, params: ListingParams) => {
  const all = await getScopeProducts(scope);
  let count = 0;
  for (const product of all) {
    const price = getCardPrice(product);
    if (scope.onlySale && !price.onSale) continue;
    if (params.minPrice !== null && (price.amount === null || price.amount < params.minPrice)) continue;
    if (params.maxPrice !== null && (price.amount === null || price.amount > params.maxPrice)) continue;
    if (!matchesFilters(productAttributeValues(product), params.filters)) continue;
    count++;
  }
  return count;
};
