import { SellerDTO } from '@mercurjs/types';

import { cacheLife, cacheTag } from 'next/cache';

import { sdk } from '../client';
import { CACHE_TAGS, cacheFailedRead } from './cache-tags';

const SELLER_FIELDS =
  'id,name,handle,description,logo,banner,is_premium,metadata,created_at,email,phone';

export const getSellerByHandle = async (
  handle: string
): Promise<SellerDTO | null> => {
  'use cache';
  cacheLife('minutes');
  cacheTag(CACHE_TAGS.sellers, CACHE_TAGS.seller(handle));

  return (
    sdk.store.sellers.query({
      handle,
      fields: SELLER_FIELDS,
      fetchOptions: { cache: 'no-store' },
    } as never) as unknown as Promise<{ sellers: SellerDTO[] }>
  )
    .then(({ sellers }) => sellers.find((s) => s.handle === handle) ?? null)
    .catch(() => {
      cacheFailedRead();
      return null;
    });
};

export type ShopSummary = Pick<SellerDTO, 'id' | 'name' | 'handle' | 'description' | 'logo' | 'banner'>;

/** Open shops, sorted by name: the shops index (all) and the home page strip (first few). */
export const listSellers = async (limit = 200): Promise<SellerDTO[]> => {
  'use cache';
  cacheLife('minutes');
  cacheTag(CACHE_TAGS.sellers);

  return (
    sdk.store.sellers.query({
      fields: SELLER_FIELDS,
      limit: 200,
      fetchOptions: { cache: 'no-store' },
    } as never) as unknown as Promise<{ sellers: SellerDTO[] }>
  )
    .then(({ sellers }) => [...sellers].sort((a, b) => a.name.localeCompare(b.name)).slice(0, limit))
    .catch(() => {
      cacheFailedRead();
      return [] as SellerDTO[];
    });
};
