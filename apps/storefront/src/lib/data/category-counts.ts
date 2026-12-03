import { cacheLife, cacheTag } from 'next/cache';

import { sdk } from '@/lib/client';

import { CACHE_TAGS, cacheFailedRead } from './cache-tags';
import { getNavTree, type NavNode } from './categories';
import { getCategoryTree } from './category-tree';
import { DEFAULT_COUNTRY } from '@/lib/i18n/locale';
import { getRegion } from './regions';

/**
 * Set NEXT_PUBLIC_HIDE_EMPTY_CATEGORIES=true to leave categories with no products out of the menus,
 * department tiles, child strips and the category rail. Off by default. Read at build time.
 */
export const HIDE_EMPTY = process.env.NEXT_PUBLIC_HIDE_EMPTY_CATEGORIES === 'true';

export type CategoryStats = {
  /** category id -> number of products in it or below it */
  counts: Record<string, number>;
  /** category id -> thumbnail of the newest product in it or below it */
  thumbs: Record<string, string>;
  /** Newest products with at most two per department (ids, newest first), for the home page "New in" row. */
  mixedNew: string[];
};

/**
 * One read of every product's categories (three small requests for about 110 products), folded into
 * a count and a thumbnail for every category at once. Nothing is requested per category.
 */
export const getCategoryStats = async (): Promise<CategoryStats> => {
  'use cache';
  cacheLife({ stale: 30, revalidate: 120, expire: 900 });
  cacheTag(CACHE_TAGS.products, CACHE_TAGS.categories);

  const tree = await getCategoryTree();
  const parent = new Map(tree.map((c) => [c.id, c.parent_category_id]));
  const region = await getRegion(DEFAULT_COUNTRY);

  type P = { id: string; thumbnail?: string | null; categories?: { id: string }[] };
  const products: P[] = [];
  const limit = 100;
  for (let offset = 0; offset < 20000; offset += limit) {
    const res = await (
      sdk.store.products.query({
        fields: 'id,thumbnail,created_at,categories.id',
        order: '-created_at',
        region_id: region?.id,
        limit,
        offset,
        fetchOptions: { cache: 'no-store' }
      } as never) as unknown as Promise<{ products: P[]; count: number }>
    ).catch(() => null);
    if (!res) {
      cacheFailedRead();
      break;
    }
    products.push(...res.products);
    if (res.products.length < limit) break;
  }

  const members = new Map<string, Set<string>>();
  const thumbs: Record<string, string> = {};
  for (const product of products) {
    for (const cat of product.categories ?? []) {
      let id: string | null | undefined = cat.id;
      const seen = new Set<string>();
      while (id && !seen.has(id)) {
        seen.add(id);
        if (!members.has(id)) members.set(id, new Set());
        members.get(id)!.add(product.id);
        if (product.thumbnail && !thumbs[id]) thumbs[id] = product.thumbnail;
        id = parent.get(id);
      }
    }
  }
  const rootOf = (id: string) => {
    let cur = id;
    const seen = new Set<string>();
    while (parent.get(cur) && !seen.has(cur)) {
      seen.add(cur);
      cur = parent.get(cur) as string;
    }
    return cur;
  };
  const perDept = new Map<string, number>();
  const mixedNew: string[] = [];
  for (const product of products) {
    const first = product.categories?.[0]?.id;
    const dept = first ? rootOf(first) : 'none';
    if ((perDept.get(dept) ?? 0) >= 2) continue;
    perDept.set(dept, (perDept.get(dept) ?? 0) + 1);
    mixedNew.push(product.id);
  }
  const counts: Record<string, number> = {};
  for (const [id, set] of members) counts[id] = set.size;
  return { counts, thumbs, mixedNew };
};

const annotate = (nodes: NavNode[], stats: CategoryStats, hide: boolean): NavNode[] =>
  nodes
    .map((n) => ({
      ...n,
      count: stats.counts[n.id] ?? 0,
      thumb: stats.thumbs[n.id] ?? null,
      children: annotate(n.children, stats, hide)
    }))
    .filter((n) => !hide || (n.count ?? 0) > 0);

/** The navigation tree with product counts; empty branches are dropped when HIDE_EMPTY is on. */
export const getNavTreeWithCounts = async (): Promise<NavNode[]> => {
  const [tree, stats] = await Promise.all([getNavTree(), getCategoryStats()]);
  return annotate(tree, stats, HIDE_EMPTY);
};
