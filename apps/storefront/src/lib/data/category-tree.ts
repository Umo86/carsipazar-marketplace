import { cacheLife, cacheTag } from 'next/cache';

import { sdk } from '@/lib/client';

import { CACHE_TAGS, cacheFailedRead } from './cache-tags';

/**
 * The whole category tree as one flat list (department -> group -> category).
 * `metadata.level` is "department" | "group" | "category"; departments also carry
 * `metadata.image` and `metadata.banner`, some groups `metadata.image`.
 * Everything here is built from the API; no handle is hard-coded.
 */
export type TreeCategory = {
  id: string;
  handle: string;
  name: string;
  rank: number;
  description: string | null;
  parent_category_id: string | null;
  metadata: Record<string, unknown> | null;
};

export const getCategoryTree = async (): Promise<TreeCategory[]> => {
  'use cache';
  cacheLife('hours');
  cacheTag(CACHE_TAGS.categories);

  return (
    sdk.store.productCategories.query({
      fields: 'id,handle,name,rank,description,parent_category_id,metadata',
      limit: 1000,
      fetchOptions: { cache: 'no-store' }
    } as never) as unknown as Promise<{ product_categories: TreeCategory[] }>
  )
    .then(({ product_categories }) =>
      [...product_categories].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0) || a.name.localeCompare(b.name))
    )
    .catch(() => {
      cacheFailedRead();
      return [] as TreeCategory[];
    });
};

export const findCategory = (tree: TreeCategory[], handle: string) => tree.find((c) => c.handle === handle) ?? null;

export const childrenOf = (tree: TreeCategory[], id: string) => tree.filter((c) => c.parent_category_id === id);

/** From the root department down to the category itself. */
export const pathTo = (tree: TreeCategory[], category: TreeCategory): TreeCategory[] => {
  const path: TreeCategory[] = [category];
  let current = category;
  const seen = new Set<string>([category.id]);
  while (current.parent_category_id) {
    const parent = tree.find((c) => c.id === current.parent_category_id);
    if (!parent || seen.has(parent.id)) break;
    path.unshift(parent);
    seen.add(parent.id);
    current = parent;
  }
  return path;
};

/** The category and every category below it. */
export const subtreeIds = (tree: TreeCategory[], category: TreeCategory): string[] => {
  const ids = [category.id];
  for (const child of childrenOf(tree, category.id)) ids.push(...subtreeIds(tree, child));
  return ids;
};

export const isDepartment = (tree: TreeCategory[], category: TreeCategory) =>
  category.metadata?.level === 'department' || (!category.metadata?.level && !category.parent_category_id);

export const departments = (tree: TreeCategory[]) => tree.filter((c) => isDepartment(tree, c));

export const metaString = (category: TreeCategory | null | undefined, key: string): string | null => {
  const value = category?.metadata?.[key];
  return typeof value === 'string' && value ? value : null;
};
