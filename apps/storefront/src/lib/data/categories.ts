import { HttpTypes } from '@medusajs/types';

import { cacheLife, cacheTag } from 'next/cache';

import { sdk } from '@/lib/client';
import { CACHE_TAGS, cacheFailedRead } from './cache-tags';
import { categoryDisplayName } from '@/lib/helpers/display-name';

interface CategoriesProps {
  query?: Record<string, unknown>;
}

export const listCategories = async ({ query }: Partial<CategoriesProps> = {}) => {
  'use cache';
  cacheLife('hours');
  cacheTag(CACHE_TAGS.categories);

  const limit = query?.limit || 100;

  const allCategories = await (sdk.store.productCategories
    .query({
      fields: 'id,handle,name,rank,metadata,parent_category_id,description,*category_children',
      include_descendants_tree: true,
      include_ancestors_tree: true,
      limit,
      ...query,
      fetchOptions: { cache: 'no-store' }
    } as never) as unknown as Promise<{ product_categories: HttpTypes.StoreProductCategory[] }>)
    .then(({ product_categories }) => product_categories)
    .catch(() => {
      cacheFailedRead();
      return [] as HttpTypes.StoreProductCategory[];
    });

  const parentCategories = allCategories.filter(cat => !cat.parent_category_id);

  const mainCategories = parentCategories.flatMap(parent => parent.category_children || []);

  const mainCategoriesWithChildren = mainCategories.map(mainCat => {
    const children = allCategories.filter(cat => cat.parent_category_id === mainCat.id);

    if (children.length > 0) {
      return {
        ...mainCat,
        category_children: children
      };
    }

    return mainCat;
  });

  return {
    parentCategories,
    categories: mainCategoriesWithChildren
  };
};

export const getCategoryByHandle = async (categoryHandle: string) => {
  'use cache';
  cacheLife('hours');
  cacheTag(CACHE_TAGS.categories, CACHE_TAGS.category(categoryHandle));

  return (sdk.store.productCategories
    .query({
      fields: 'id,name,handle,parent_category_id,*category_children',
      handle: categoryHandle,
      include_descendants_tree: true,
      fetchOptions: { cache: 'no-store' }
    } as never) as unknown as Promise<HttpTypes.StoreProductCategoryListResponse>)
    .then(({ product_categories }) => product_categories[0] ?? null)
    .catch(() => {
      cacheFailedRead();
      return null;
    });
};

// Medusa's `/store/products?category_id=` filters by the exact category only —
// it does not walk into descendants. To make a parent category page list every
// product beneath it, collect the whole subtree of ids and pass them all.
export const collectCategorySubtreeIds = (
  category: Pick<HttpTypes.StoreProductCategory, 'id' | 'category_children'>
): string[] => {
  const ids = [category.id];
  for (const child of category.category_children ?? []) {
    ids.push(...collectCategorySubtreeIds(child));
  }
  return ids;
};

/**
 * Lean category node for navigation and home tiles.
 * Level 1 = department, level 2 = group, level 3 = category (ordered by `rank`).
 */
export type NavNode = {
  id: string;
  handle: string;
  name: string;
  rank: number;
  /** Plain image URL (departments: metadata.image). */
  image: string | null;
  /** Wide banner URL (departments: metadata.banner). */
  banner: string | null;
  /** Products in this category and everything below it (filled by getNavTreeWithCounts). */
  count?: number;
  /** Thumbnail of the newest product below it, used when the category has no picture of its own. */
  thumb?: string | null;
  children: NavNode[];
};

type FlatCategory = {
  id: string;
  handle: string;
  name: string;
  rank?: number | null;
  metadata?: Record<string, unknown> | null;
  parent_category_id?: string | null;
};

const asUrl = (v: unknown): string | null => (typeof v === 'string' && v.startsWith('http') ? v : null);

/**
 * The whole category tree as roots (departments) -> groups -> categories.
 * One flat request (about 400 rows) is turned into a tree here, so any depth works and
 * the cached value only holds the few fields the navigation needs.
 * Cached once; the header, mega menu, drawer and home page all read this one copy.
 */
export const getNavTree = async (): Promise<NavNode[]> => {
  'use cache';
  cacheLife('hours');
  cacheTag(CACHE_TAGS.categories);

  const flat = await (sdk.store.productCategories
    .query({
      fields: 'id,handle,name,rank,metadata,parent_category_id',
      limit: 1000,
      fetchOptions: { cache: 'no-store' }
    } as never) as unknown as Promise<{ product_categories: FlatCategory[] }>)
    .then(({ product_categories }) => product_categories)
    .catch(() => {
      cacheFailedRead();
      return [] as FlatCategory[];
    });

  const nodes = new Map<string, NavNode>();
  for (const c of flat) {
    nodes.set(c.id, {
      id: c.id,
      handle: c.handle,
      name: categoryDisplayName(c.name),
      rank: c.rank ?? 0,
      image: asUrl(c.metadata?.image),
      banner: asUrl(c.metadata?.banner),
      children: []
    });
  }
  const roots: NavNode[] = [];
  for (const c of flat) {
    const node = nodes.get(c.id)!;
    const parent = c.parent_category_id ? nodes.get(c.parent_category_id) : undefined;
    if (parent) parent.children.push(node);
    else if (!c.parent_category_id) roots.push(node);
  }
  const sort = (list: NavNode[]) => {
    list.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
    list.forEach((n) => sort(n.children));
  };
  sort(roots);
  return roots;
};

/** Every category id in a node's subtree (itself included), for product queries by department. */
export const collectNavIds = (node: NavNode): string[] => [
  node.id,
  ...node.children.flatMap(collectNavIds)
];
