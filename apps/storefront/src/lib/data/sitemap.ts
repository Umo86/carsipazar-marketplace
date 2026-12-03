import { cacheLife, cacheTag } from 'next/cache';

import { sdk } from '@/lib/client';
import { DEFAULT_COUNTRY } from '@/lib/i18n/locale';

import { CACHE_TAGS, cacheFailedRead } from './cache-tags';
import { getCategoryStats } from './category-counts';
import { getCategoryTree } from './category-tree';
import { getRegion } from './regions';

export type SitemapData = {
  /** Handles of every department and category that holds at least one product (directly or below it). */
  categories: string[];
  products: Array<{ handle: string; updatedAt: string | null }>;
  shops: Array<{ handle: string; updatedAt: string | null }>;
};

const EMPTY: SitemapData = { categories: [], products: [], shops: [] };

/**
 * What the sitemap lists besides the fixed pages. Cached for an hour; when the API cannot be reached this
 * answers with nothing (so the sitemap still has its fixed pages) and is asked again a minute later.
 */
export const getSitemapData = async (): Promise<SitemapData> => {
  'use cache';
  cacheLife('hours');
  cacheTag(CACHE_TAGS.products, CACHE_TAGS.categories, CACHE_TAGS.sellers);

  try {
    const [tree, stats, region] = await Promise.all([getCategoryTree(), getCategoryStats(), getRegion(DEFAULT_COUNTRY)]);
    const categories = tree.filter((c) => (stats.counts[c.id] ?? 0) > 0).map((c) => c.handle);

    const products: SitemapData['products'] = [];
    const limit = 100;
    for (let offset = 0; offset < 20000; offset += limit) {
      const res = await (
        sdk.store.products.query({
          fields: 'id,handle,updated_at',
          region_id: region?.id,
          order: 'created_at',
          limit,
          offset,
          fetchOptions: { cache: 'no-store' }
        } as never) as unknown as Promise<{ products: Array<{ handle?: string; updated_at?: string }> }>
      );
      for (const p of res.products) if (p.handle) products.push({ handle: p.handle, updatedAt: p.updated_at ?? null });
      if (res.products.length < limit) break;
    }

    const { sellers } = await (sdk.store.sellers.query({
      fields: 'id,handle,updated_at',
      limit: 200,
      fetchOptions: { cache: 'no-store' }
    } as never) as unknown as Promise<{ sellers: Array<{ handle?: string; updated_at?: string }> }>);
    const shops = sellers.filter((s) => s.handle).map((s) => ({ handle: s.handle as string, updatedAt: s.updated_at ?? null }));

    return { categories, products, shops };
  } catch {
    cacheFailedRead();
    return EMPTY;
  }
};
