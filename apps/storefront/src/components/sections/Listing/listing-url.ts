import type { ListingParams } from '@/lib/data/listing';

/** Builds the address of a listing page for a set of parameters (filters as comma lists). */
export const listingHref = (
  locale: string,
  path: string,
  params: ListingParams,
  query?: string,
  change?: (next: ListingParams) => void
) => {
  const next: ListingParams = {
    ...params,
    filters: Object.fromEntries(Object.entries(params.filters).map(([k, v]) => [k, [...v]]))
  };
  change?.(next);
  const qs = new URLSearchParams();
  if (query) qs.set('query', query);
  for (const [key, values] of Object.entries(next.filters)) if (values.length) qs.set(key, values.join(','));
  if (next.minPrice !== null) qs.set('min_price', String(next.minPrice));
  if (next.maxPrice !== null) qs.set('max_price', String(next.maxPrice));
  if (next.sort !== 'created_at') qs.set('sortBy', next.sort);
  if (next.page > 1) qs.set('page', String(next.page));
  const s = qs.toString();
  return `/${locale}${path}${s ? `?${s}` : ''}`;
};
