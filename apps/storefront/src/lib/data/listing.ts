import { HttpTypes } from '@medusajs/types';
import { cacheLife, cacheTag } from 'next/cache';

import { sdk } from '@/lib/client';

import { CACHE_TAGS, cacheFailedRead } from './cache-tags';
import { getOfferIndex, priceFromOffers, scopeOffers, cheapestOffer, type CardInfo } from './offer-index';
import { expandQuery, foldTr } from '@/lib/i18n/catalogue';
import { translatedSearchText } from '@/lib/i18n/local-text';
import { getCategoryTree } from './category-tree';
import { getRegion } from './regions';

export type { CardInfo } from './offer-index';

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
  /** Medusa country code (use countryOf(locale)), never the raw site locale. */
  countryCode: string;
  /** Site locale the shopper is on. Only /tr search uses it (Turkish words are mapped to English ones). */
  locale?: string;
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
  shops: Record<string, CardInfo>;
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
  'id,title,handle,description,thumbnail,created_at,*images,*variants.options,*product_attribute_values,*product_attribute_values.attribute,+material,metadata';

export const getProductIdsForSeller = async (sellerId: string): Promise<string[]> => {
  const { byProduct } = await getOfferIndex();
  return Object.entries(byProduct)
    .filter(([, offers]) => offers.some((o) => o.sellerId === sellerId))
    .map(([productId]) => productId);
};

/**
 * product id -> what its card shows: shop, price (current and "was" from the same offer) and, on a
 * shop's own list, the offer to link to. Only that shop's offers count when `sellerId` is given;
 * only reduced offers count when `onlySale` is set.
 */
export const withShops = async (
  products: HttpTypes.StoreProduct[],
  opts: { sellerId?: string; onlySale?: boolean } = {}
): Promise<Record<string, CardInfo>> => {
  const { byProduct } = await getOfferIndex();
  const result: Record<string, CardInfo> = {};
  for (const product of products) {
    const offers = scopeOffers(byProduct[product.id], opts);
    if (!offers.length) continue;
    const best = cheapestOffer(offers);
    result[product.id] = {
      shop: best?.shop || undefined,
      offerId: opts.sellerId ? best?.id : undefined,
      price: priceFromOffers(offers)
    };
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

/* ------------------------------------------------------------------ search */

const escapeRe = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const stripTags = (html: string) => html.replace(/<[^>]*>/g, ' ');

export const searchWords = (query: string) =>
  Array.from(new Set(query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)));

/** True when every search word appears as a whole word in the text. */
const hasWords = (words: string[], text: string) =>
  words.every((w) => new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(w)}([^\\p{L}\\p{N}]|$)`, 'iu').test(text));

/** Same, where each search word may be one of several alternatives (Turkish word and its English meanings). */
const hasGroups = (groups: string[][], text: string) => groups.every((g) => g.some((w) => hasWords([w], text)));

/**
 * Whole-word search. Title matches rank first, then description, colour, material and other attributes,
 * then products sold by a shop whose name matches. Every word must match.
 */
const searchProducts = async (
  all: HttpTypes.StoreProduct[],
  query: string,
  locale?: string
): Promise<{ product: HttpTypes.StoreProduct; rank: number }[]> => {
  const words = searchWords(query);
  if (!words.length) return all.map((product) => ({ product, rank: 0 }));
  // /gb: one group per word (unchanged behaviour). /tr: Turkish category, colour and material words also match their English meanings.
  let groups: string[][] = words.map((w) => [w]);
  // /tr folds Turkish letters on both sides (see foldTr); /gb compares the text as it is.
  let fold = (text: string) => text;
  if (locale) {
    const tree = await getCategoryTree();
    const mapped = expandQuery(locale, query, Object.fromEntries(tree.map((c) => [c.handle, c.name])));
    if (mapped?.length) {
      groups = mapped;
      fold = foldTr;
    }
  }
  const { byProduct } = await getOfferIndex();
  const out: { product: HttpTypes.StoreProduct; rank: number }[] = [];
  for (const product of all) {
    // each language also searches the translated title and description stored on the product's metadata (title_tr on /tr, title_en on /gb)
    const trText = translatedSearchText(product, locale);
    const title = `${product.title ?? ''} ${trText.title}`.trim();
    const attrs = ((product as unknown as { product_attribute_values?: { name?: string }[] }).product_attribute_values ?? [])
      .map((v) => v.name ?? '')
      .join(' ');
    const options = (product.variants ?? []).flatMap((v) => (v.options ?? []).map((o) => o.value)).join(' ');
    const material = String((product as unknown as { material?: string }).material ?? '');
    const shops = (byProduct[product.id] ?? []).map((o) => o.shop).join(' ');
    if (hasGroups(groups, fold(title))) out.push({ product, rank: 0 });
    else if (hasGroups(groups, fold(`${title} ${stripTags(product.description ?? '')} ${stripTags(trText.description)} ${attrs} ${options} ${material}`))) out.push({ product, rank: 1 });
    else if (hasGroups(groups, fold(`${title} ${shops}`))) out.push({ product, rank: 2 });
  }
  return out;
};

/** Products in a scope with their search rank (0 when there is no query). */
const loadEntries = async (scope: ListingScope) => {
  const { query, locale, ...rest } = scope;
  const all = await getScopeProducts(rest);
  return query ? searchProducts(all, query, locale) : all.map((product) => ({ product, rank: 0 }));
};

/** Shops whose name contains every search word as a whole word. */
export const matchingShopIds = async (query: string): Promise<string[]> => {
  const words = searchWords(query);
  if (!words.length) return [];
  const { byProduct } = await getOfferIndex();
  const seen = new Map<string, string>();
  for (const offers of Object.values(byProduct)) for (const o of offers) seen.set(o.sellerId, o.shop);
  return [...seen].filter(([, name]) => hasWords(words, name)).map(([id]) => id);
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
  const [loaded, defs, { byProduct }] = await Promise.all([loadEntries(scope), getFacetDefs(), getOfferIndex()]);
  const offerOpts = { sellerId: scope.sellerId, onlySale: scope.onlySale };

  const entries = loaded.map(({ product, rank }) => ({
    product,
    rank,
    price: priceFromOffers(scopeOffers(byProduct[product.id], offerOpts)),
    hasOffer: scopeOffers(byProduct[product.id], offerOpts).length > 0,
    values: productAttributeValues(product)
  }));

  const inScope = scope.onlySale ? entries.filter((e) => e.hasOffer) : entries;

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
    sorted.sort(
      (a, b) =>
        a.rank - b.rank ||
        new Date(b.product.created_at as string).getTime() - new Date(a.product.created_at as string).getTime()
    );
  }

  const count = sorted.length;
  const pages = Math.max(Math.ceil(count / LISTING_PAGE_SIZE), 1);
  const page = Math.min(params.page, pages);
  const slice = sorted.slice((page - 1) * LISTING_PAGE_SIZE, page * LISTING_PAGE_SIZE).map((e) => e.product);

  const amounts = inScope.map((e) => e.price.amount).filter((a): a is number => a !== null);
  const priceBounds = amounts.length ? { min: Math.floor(Math.min(...amounts)), max: Math.ceil(Math.max(...amounts)) } : null;

  return { products: slice, count, page, pages, facets, priceBounds, shops: await withShops(slice, offerOpts) };
};

/** Newest products in a scope, for carousels. */
export const getNewest = async (scope: ListingScope, limit = 12) => {
  const loaded = await loadEntries(scope);
  const products = loaded
    .map((e) => e.product)
    .sort((a, b) => new Date(b.created_at as string).getTime() - new Date(a.created_at as string).getTime())
    .slice(0, limit);
  return { products, shops: await withShops(products, { sellerId: scope.sellerId, onlySale: scope.onlySale }) };
};

/** Number of products matching the scope and the active filters (for headings). */
export const countListing = async (scope: ListingScope, params: ListingParams) => {
  const [loaded, { byProduct }] = await Promise.all([loadEntries(scope), getOfferIndex()]);
  const offerOpts = { sellerId: scope.sellerId, onlySale: scope.onlySale };
  let count = 0;
  for (const { product } of loaded) {
    const offers = scopeOffers(byProduct[product.id], offerOpts);
    if (scope.onlySale && !offers.length) continue;
    const price = priceFromOffers(offers);
    if (params.minPrice !== null && (price.amount === null || price.amount < params.minPrice)) continue;
    if (params.maxPrice !== null && (price.amount === null || price.amount > params.maxPrice)) continue;
    if (!matchesFilters(productAttributeValues(product), params.filters)) continue;
    count++;
  }
  return count;
};
